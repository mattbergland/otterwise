"""Build the puzzle catalog from English Wikipedia's public Action API."""

import argparse
import concurrent.futures
import html
import json
import re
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


def query(endpoint=API, **params):
    url = endpoint + "?" + urllib.parse.urlencode({
        "action": "query", "format": "json", "formatversion": 2, **params,
    })
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    for attempt in range(5):
        try:
            with urllib.request.urlopen(request, timeout=25) as response:
                data = json.load(response)
            if "error" in data:
                raise RuntimeError(data["error"])
            return data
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


def collect(titles):
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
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
            if len(categories) < 4 or not extract:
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
    return list(items.values())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "data/articles.json")
    args = parser.parse_args()
    titles = read_titles()
    print(f"Fetching {len(titles)} curated Wikipedia titles", flush=True)
    articles = collect(titles)
    args.output.write_text(json.dumps(articles, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(f"Wrote {len(articles)} articles to {args.output}")
