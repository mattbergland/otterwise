"""Discover extra Otterwise candidates in English Wikipedia subject categories."""

import argparse
import concurrent.futures
import json
import re
import sqlite3
from collections import deque
from pathlib import Path

if __package__:
    from . import fetch_wikipedia as wiki
else:
    import fetch_wikipedia as wiki


ROOTS = {
    "AI": ("Artificial intelligence", "Machine learning", "Machine learning algorithms",
           "Artificial intelligence researchers", "Large language models", "Natural language processing software",
           "Computer vision", "Robotics"),
    "Culture": ("Video games by genre", "Indie video games", "Video game franchises", "Hacker culture",
                "Films about computing", "Television series about computing", "Internet memes",
                "Science fiction works"),
    "Hardware": ("Computer hardware", "Computer hardware by type", "Microprocessors", "Microcomputers",
                 "Computer terminals", "Space technology", "Spacecraft by type", "Computer data storage"),
    "Internet": ("Internet culture", "Internet history", "Internet protocols", "Internet properties by type",
                 "Social media", "Web browsers", "Internet memes", "Cryptographic protocols"),
    "Languages": ("Programming languages", "Programming languages by paradigm", "Programming language families",
                  "Programming languages by creation date", "Domain-specific programming languages",
                  "Compilers", "Interpreters (computing)"),
    "Math": ("Theorems", "Mathematical conjectures", "Mathematical constants", "Mathematical paradoxes",
             "Mathematical problems", "Graph theory", "Number theory", "Mathematicians", "Mathematical theorems"),
    "People": ("Computer scientists", "Computer programmers", "Computer pioneers", "Computer systems researchers",
               "History of computing hardware", "Turing Award laureates", "Cryptographers",
               "American computer businesspeople", "Free software programmers"),
    "Silicon Valley": ("Technology companies of the United States", "Technology companies by country",
                       "Companies based in Silicon Valley", "Venture capital firms",
                       "Venture capitalists", "Technology company founders", "Software companies by country",
                       "Defunct computer companies", "Video game companies"),
    "Software engineering": ("Software engineering", "Software development tools", "Software testing",
                             "Software design patterns", "Algorithms", "Data structures", "Version control systems",
                             "Integrated development environments", "Software development methodologies"),
    "Systems": ("Software by type", "Operating systems", "Software by platform", "Database management systems",
                "Free software by type", "Computer security software", "Virtualization software",
                "Distributed computing", "Cryptographic software"),
}

SKIP_CATEGORY = re.compile(
    r"(?:\bstubs\b|\blists?\b|^Wikipedia|^Articles|^Works about|^Categories by|"
    r"^Media about|\bfictional (?!computers)|^Images of)", re.I,
)


def members(category):
    params = {"list": "categorymembers", "cmtitle": "Category:" + category, "cmlimit": "max",
              "cmnamespace": "0|14", "cmtype": "page|subcat", "cmprop": "title"}
    continuation = {}
    while True:
        response = wiki.query(**params, **continuation)
        yield from response["query"]["categorymembers"]
        continuation = response.get("continue")
        if not continuation:
            return


def discover(topic, limit, max_categories, max_depth):
    queue = deque((category, 0) for category in ROOTS[topic])
    visited, titles = set(), {}
    while queue and len(visited) < max_categories and len(titles) < limit:
        category, depth = queue.popleft()
        if category in visited or SKIP_CATEGORY.search(category):
            continue
        visited.add(category)
        for member in members(category):
            title = member["title"]
            if member["ns"] == 14:
                if depth < max_depth:
                    queue.append((title.removeprefix("Category:"), depth + 1))
            elif not wiki.EXCLUDED_TITLE.match(title):
                titles.setdefault(title, 2 + int(depth > 1))
                if len(titles) >= limit:
                    break
    return topic, titles


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--cache", type=Path)
    parser.add_argument("--limit", type=int, default=1700, help="Maximum candidate count per topic.")
    parser.add_argument("--categories", type=int, default=105, help="Maximum categories crawled per topic.")
    parser.add_argument("--depth", type=int, default=3)
    args = parser.parse_args()
    wiki.cache_path = args.cache
    if wiki.cache_path:
        with sqlite3.connect(wiki.cache_path) as cache:
            cache.execute("CREATE TABLE IF NOT EXISTS queries (key TEXT PRIMARY KEY, response TEXT NOT NULL)")
    with concurrent.futures.ThreadPoolExecutor(max_workers=len(ROOTS)) as pool:
        jobs = [pool.submit(discover, topic, args.limit, args.categories, args.depth) for topic in ROOTS]
        candidates = {}
        for job in concurrent.futures.as_completed(jobs):
            topic, titles = job.result()
            candidates[topic] = titles
            print(f"{topic}: {len(titles)} candidate titles", flush=True)
    curated = wiki.read_titles()
    seen = set(curated)
    rows = []
    for topic in sorted(candidates, key=lambda topic: (len(candidates[topic]), topic)):
        rows.append("@" + topic)
        for difficulty in (2, 3):
            rows.append("=" + str(difficulty))
            for title, level in candidates[topic].items():
                if level == difficulty and title not in seen:
                    seen.add(title)
                    rows.append("\\" + title if title.startswith(("@", "=", "#", "\\")) else title)
    args.output.write_text("\n".join(rows) + "\n")
    print(f"Harvested {len(seen) - len(curated)} extra candidates to {args.output}")


if __name__ == "__main__":
    main()
