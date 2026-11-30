"""Build the puzzle catalog from English Wikipedia's public Action API."""

import argparse
import concurrent.futures
import html
import json
import math
import re
import threading
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
API = "https://en.wikipedia.org/w/api.php"
WIKIDATA = "https://www.wikidata.org/w/api.php"
USER_AGENT = "Otterwise/1.0 (https://github.com/mattbergland/otterwise)"
MAX_CATEGORY_PAGES = 500
SPECIFIC_CATEGORY_PAGES = 150
MIN_SPECIFIC_CLUES = 3
MIN_CLUES = 4
MAX_CLUES = 8
MIN_SPECIFICITY = 0.82
REQUEST_INTERVAL = 0.6
REQUEST_LOCK = threading.Lock()
next_request = 0.0
MAINTENANCE = re.compile(
    r"^(?:articles?\b|all articles\b|wikipedia\b|cs1\b|webarchive\b|use (?:dmy|mdy|"
    r"american|british|canadian|australian|new zealand|indian|irish|oxford)\b|"
    r"short description\b|pages?\b|commons category\b|wikidata\b|"
    r"coordinates?\b|redirects?\b|disambiguation\b|infobox\b|"
    r"subscription required\b|harv and sfn\b|engvar\b|official website\b|"
    r"template\b|cleanup\b|ambiguous acronym\b)|"
    r"\b(?:cleanup required|potentially dated statements|needing additional references|"
    r"source attribution|standards without published specifications)\b",
    re.I,
)


def wait_for_request_slot(delay=0):
    global next_request
    with REQUEST_LOCK:
        if delay:
            next_request = max(next_request, time.monotonic() + delay)
            return
        time.sleep(max(0, next_request - time.monotonic()))
        next_request = time.monotonic() + REQUEST_INTERVAL


def query(endpoint=API, **params):
    url = endpoint + "?" + urllib.parse.urlencode({
        "action": "query", "format": "json", "formatversion": 2, **params,
    })
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    for attempt in range(5):
        try:
            wait_for_request_slot()
            with urllib.request.urlopen(request, timeout=25) as response:
                data = json.load(response)
            if "error" in data:
                raise RuntimeError(data["error"])
            return data
        except urllib.error.HTTPError as error:
            if attempt == 4 or error.code not in (429, 500, 502, 503, 504):
                raise
            retry_after = error.headers.get("Retry-After", "")
            delay = max(30 if error.code == 429 else 0, 2 ** attempt)
            if retry_after.isdecimal():
                delay = max(delay, int(retry_after))
            print(f"Wikimedia returned HTTP {error.code}; pausing requests for {delay} seconds", flush=True)
            wait_for_request_slot(delay)
        except (urllib.error.URLError, TimeoutError, RuntimeError):
            if attempt == 4:
                raise
            time.sleep(2 ** attempt)


def batches(seq, size):
    return [seq[start:start + size] for start in range(0, len(seq), size)]


def read_titles():
    items = {}
    for row in (ROOT / "data/titles.txt").read_text().splitlines():
        if not row or row.startswith("#"):
            continue
        if row.startswith("@"):
            topic = row[1:]
        elif row.startswith("="):
            difficulty = int(row[1:])
        else:
            title, *aliases = row.split("|")
            items[title] = (topic, difficulty, aliases)
    return items


def page_batch(titles):
    params = {
        "titles": "|".join(titles), "prop": "categories|extracts|pageimages|pageprops",
        "redirects": 1, "clshow": "!hidden", "cllimit": "max",
        "exintro": 1, "explaintext": 1, "exlimit": "max",
        "piprop": "thumbnail|name", "pithumbsize": 320, "pilimit": "max",
        "pifree": 1, "ppprop": "disambiguation|wikibase_item",
    }
    pages, renames = {}, {}
    continuation = {}
    while True:
        data = query(**params, **continuation)
        result = data["query"]
        for item in result.get("normalized", []) + result.get("redirects", []):
            renames[item["from"]] = item["to"]
        for page in result["pages"]:
            if "pageid" not in page:
                continue
            saved = pages.setdefault(page["title"], {"categories": []})
            saved["categories"].extend(item["title"][9:] for item in page.get("categories", []))
            saved.update({key: value for key, value in page.items() if key != "categories"})
        continuation = data.get("continue")
        if not continuation:
            break

    pairs = {}
    for title in titles:
        canonical, seen = title, set()
        while canonical in renames and canonical not in seen:
            seen.add(canonical)
            canonical = renames[canonical]
        if canonical in pages:
            pairs[title] = pages[canonical]
    return pairs


def text_only(value):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", value))).strip()


def redirects_batch(ids):
    aliases = {}
    continuation = {}
    while True:
        data = query(pageids="|".join(map(str, ids)), prop="redirects", rdlimit="max", rdnamespace=0, **continuation)
        for page in data["query"]["pages"]:
            aliases.setdefault(page["pageid"], []).extend(
                item["title"] for item in page.get("redirects", [])
            )
        continuation = data.get("continue")
        if not continuation:
            return aliases


def wikidata_batch(ids):
    entities = query(
        WIKIDATA, action="wbgetentities", ids="|".join(ids), props="aliases", languages="en",
    )["entities"]
    return {
        item: [alias["value"] for alias in entity.get("aliases", {}).get("en", [])]
        for item, entity in entities.items()
    }


CLUE_STOPWORDS = set(
    "about among and are around for from has have into its new not over per that the their this through time "
    "under use used using what when where which who will with without".split()
)


def clue_words(value):
    value = re.sub(r"\([^()]*\)|\[[^\[\]]*\]", " ", value)
    value = "".join(
        letter for letter in unicodedata.normalize("NFKD", value.casefold())
        if not unicodedata.combining(letter)
    )
    return {
        word for word in re.findall(r"[^\W_]+", value) if len(word) >= 3 and word not in CLUE_STOPWORDS
    }


def category_sizes(names):
    data = query(titles="|".join("Category:" + name for name in names), prop="categoryinfo")
    return {
        page["title"][9:]: info["pages"]
        for page in data["query"]["pages"]
        if (info := page.get("categoryinfo")) and not info.get("hidden")
    }


def select_clues(categories, sizes):
    ranked = sorted(
        (name for name in categories if 0 < sizes.get(name, 0) <= MAX_CATEGORY_PAGES),
        key=lambda name: (sizes[name], name),
    )
    if len(ranked) < MIN_CLUES or sum(sizes[name] <= SPECIFIC_CATEGORY_PAGES for name in ranked) < MIN_SPECIFIC_CLUES:
        return None
    specificity = sum(1 / math.log1p(sizes[name]) for name in ranked[:MIN_CLUES])
    if specificity < MIN_SPECIFICITY:
        return None
    return ranked[:MAX_CLUES], round(specificity, 4)


def category_memberships(anchor, other_clues):
    params = {
        "generator": "categorymembers", "gcmtitle": "Category:" + anchor,
        "gcmnamespace": 0, "gcmtype": "page", "gcmlimit": "max",
        "prop": "categories", "cllimit": "max",
        "clcategories": "|".join("Category:" + name for name in other_clues),
    }
    memberships = {}
    continuation = {}
    while True:
        result = query(**params, **continuation)
        for page in result.get("query", {}).get("pages", []):
            matches = memberships.setdefault(page["pageid"], set())
            matches.update(category["title"][9:] for category in page.get("categories", []))
        continuation = result.get("continue")
        if not continuation:
            return memberships


def certify_clues(articles):
    anchor = articles[0]["categories"][0]
    others = sorted({name for article in articles for name in article["categories"][1:]})
    memberships = category_memberships(anchor, others)
    return {
        article["id"]: sorted(
            page_id for page_id, matched in memberships.items()
            if matched.issuperset(article["categories"][1:])
        )
        for article in articles
    }


def image_batch(names):
    data = query(
        titles="|".join("File:" + name for name in names), redirects=1,
        prop="imageinfo", iiprop="url|extmetadata",
        iiextmetadatafilter="Artist|Credit|LicenseShortName|LicenseUrl|Attribution",
    )["query"]
    images = {}
    for page in data["pages"]:
        if not page.get("imageinfo"):
            continue
        info = page["imageinfo"][0]
        metadata = info.get("extmetadata", {})
        field = lambda name: text_only(metadata.get(name, {}).get("value", ""))
        license_name = field("LicenseShortName")
        if not license_name or "fair use" in license_name.lower():
            continue
        artist = field("Attribution") or field("Artist") or field("Credit")
        images[page["title"][5:]] = {
            "artist": artist,
            "license": license_name,
            "licenseUrl": field("LicenseUrl"),
            "fileUrl": info["descriptionurl"],
        }
    for item in reversed(data.get("normalized", []) + data.get("redirects", [])):
        target = item["to"][5:]
        if target in images:
            images[item["from"][5:]] = images[target]
    return images


def collect(titles, workers):
    with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as pool:
        found = dict(pair for batch in pool.map(page_batch, batches(list(titles), 16)) for pair in batch.items())
        items = {}
        wikidata_ids = {}
        for requested, (topic, difficulty, aliases) in titles.items():
            page = found.get(requested)
            if not page or "disambiguation" in page.get("pageprops", {}):
                continue
            categories = list(dict.fromkeys(
                name for name in page["categories"] if not MAINTENANCE.search(name)
            ))
            spoilers = set().union(*(clue_words(value) for value in (page["title"], requested, *aliases)))
            categories = [name for name in categories if not (clue_words(name) & spoilers)]
            extract = re.sub(r"\s+", " ", page.get("extract", "").split("\n")[0]).strip()
            if len(categories) < MIN_CLUES or not extract:
                continue
            if len(extract) > 730:
                boundary = extract.rfind(". ", 260, 728)
                extract = extract[:boundary + 1] if boundary > 0 else extract[:720].rsplit(" ", 1)[0] + "…"
            canonical = page["title"]
            wikidata_ids[page["pageid"]] = page.get("pageprops", {}).get("wikibase_item")
            article = items.setdefault(canonical, {
                "title": canonical, "id": page["pageid"],
                "topic": topic, "difficulty": difficulty, "aliases": [],
                "categories": categories, "extract": extract,
                "url": "https://en.wikipedia.org/wiki/" + urllib.parse.quote(canonical.replace(" ", "_")),
            })
            for alias in [requested, *aliases]:
                if alias != canonical and alias not in article["aliases"]:
                    article["aliases"].append(alias)

        category_names = sorted({name for article in items.values() for name in article["categories"]})
        print(f"Checking sizes of {len(category_names)} categories across {len(items)} candidate articles", flush=True)
        sizes = {
            name: size for result in pool.map(category_sizes, batches(category_names, 50))
            for name, size in result.items()
        }
        by_anchor, audit = {}, {}
        for title, article in list(items.items()):
            selected = select_clues(article["categories"], sizes)
            if not selected:
                del items[title]
                continue
            article["categories"], specificity = selected
            audit[str(article["id"])] = {
                "sizes": [sizes[name] for name in article["categories"]],
                "specificity": specificity,
            }
            by_anchor.setdefault(article["categories"][0], []).append(article)
        print(f"{len(items)} pass the specificity gate; checking their intersections", flush=True)
        intersections = {
            page_id: matches
            for result in pool.map(certify_clues, (group for value in by_anchor.values() for group in batches(value, 7)))
            for page_id, matches in result.items()
        }
        for title, article in list(items.items()):
            page_id = article["id"]
            if intersections[page_id] == [page_id]:
                audit[str(page_id)]["intersection"] = intersections[page_id]
            else:
                del items[title]
                del audit[str(page_id)]

        wikidata_ids = {article["id"]: wikidata_ids[article["id"]] for article in items.values()}
        names = sorted({
            page["pageimage"] for page in found.values()
            if page["title"] in items and "pageimage" in page and "thumbnail" in page
        })
        print(f"{len(items)} eligible articles; resolving aliases, redirects and {len(names)} image credits", flush=True)
        redirect_jobs = [pool.submit(redirects_batch, batch) for batch in batches(list(wikidata_ids), 25)]
        entity_ids = sorted({item for item in wikidata_ids.values() if item})
        wikidata_jobs = [pool.submit(wikidata_batch, batch) for batch in batches(entity_ids, 40)]
        credits = dict(pair for batch in pool.map(image_batch, batches(names, 20)) for pair in batch.items())
        redirects = {key: value for job in redirect_jobs for key, value in job.result().items()}
        wikidata = {key: value for job in wikidata_jobs for key, value in job.result().items()}
        for article in items.values():
            values = article["aliases"] + wikidata.get(wikidata_ids[article["id"]], []) + redirects.get(article["id"], [])
            article["aliases"] = list(dict.fromkeys(value for value in values if value != article["title"]))
        for page in found.values():
            name = page.get("pageimage")
            if page["title"] in items and name in credits and "thumbnail" in page:
                items[page["title"]]["image"] = {
                    **credits[name], "url": page["thumbnail"]["source"],
                }
    return list(items.values()), audit


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "data/articles.json")
    parser.add_argument("--audit", type=Path, default=ROOT / "data/clue-audit.json")
    parser.add_argument("--workers", type=int, default=3)
    args = parser.parse_args()
    titles = read_titles()
    print(f"Fetching {len(titles)} curated Wikipedia titles", flush=True)
    articles, audit = collect(titles, args.workers)
    print(f"Eligible per topic: {dict(sorted((topic, sum(a['topic'] == topic for a in articles)) for topic in {a['topic'] for a in articles}))}", flush=True)
    if len(articles) < 400:
        parser.error(f"Only {len(articles)} articles passed; expand the curated list before publishing")
    args.output.write_text(json.dumps(articles, ensure_ascii=False, separators=(",", ":")) + "\n")
    args.audit.write_text(json.dumps(audit, separators=(",", ":")) + "\n")
    print(f"Wrote {len(articles)} articles to {args.output}")
