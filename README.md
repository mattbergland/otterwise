# Otterwise

A daily Wikipedia category guessing game about software, AI, mathematics, venture capital, and the history and culture of tech. Inspired by [Catfishing](https://catfishing.net/).

## Run locally

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Run `npm test`, `npm run typecheck`, and `npm run build` to verify. No accounts, environment variables, or database are required. Stats are stored in the browser and can be exported in Settings.

## Catalog

`data/titles.txt` is the curated list of article candidates, grouped by theme and difficulty. It includes candidates inspired by the community [Catfishing database](https://desmony.github.io/cfdb/). Run `npm run data` to rebuild `data/articles.json` and `data/clue-audit.json` with the public Wikipedia and Wikidata APIs. Hidden, maintenance, listing, and title-repeating categories are removed, as are categories with more than 500 pages. An article needs five to eight clues, including at least three categories of at most 150 pages. The selection must cover distinct facets, contain a defining clue from the article description or lead, and not be dominated by generic dates or types. The intersection must contain only the answer; alternatives matching all but one clue are checked against the answer's 60-day pageviews. Popularity is not used to rank or filter answers themselves.

A blind guessability check shows only the chosen categories to a model and requires the answer or an accepted alias among its first three guesses. Results are reused from `data/guessability.json`; set `OPENAI_API_KEY` only when checking new clues. An optional local `--cache /path/to/responses.sqlite` resumes interrupted runs without refetching Wikipedia responses. Neither the app nor its test suite needs the key.

`data/clue-exclusions.json` records editorial exclusions: real categories that are misleading or too generic to show for a specific answer.

To expand an existing catalog, run `python3 scripts/harvest_wikipedia.py /path/to/candidates.txt --cache /path/to/responses.sqlite`, then `npm run data -- --extend data/cfdb-expansion.txt --extend /path/to/candidates.txt --cache /path/to/responses.sqlite`. The expansion excludes stubs, lists, and pages without a tech or math signal before applying the existing clue and blind-guess gates. It preserves the released articles and checkpoints each batch, including the existing guess cache.

Run the pipeline's unit tests with `python3 -m unittest discover -s tests -p 'test_*.py'`. Catalog and schedule checks run with `npm test`.

Day 1 is November 30, 2026 in the browser's local time, with its original questions pinned in `data/published-days.json`. Before applying an expanded catalog, run `node --experimental-strip-types scripts/pin_schedule.mjs YYYY-MM-DD` against the previous release with the last date already published. This preserves the exact order of all published questions. Only unplayed future rounds are rebalanced. Shorter topic tracks are spaced across the remaining cycle, using extra questions from larger tracks when ten distinct topics are not possible. Every article appears once before the cycle restarts, including when its end falls partway through a round.

Attempts record the article ID they were played against. During load or import, an older round without IDs, or a round whose attempted IDs don't match the current puzzle, is skipped. Settings and matching rounds are preserved.

Article text and categories are provided by Wikipedia contributors under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Extracts are shortened. See individual thumbnail credits for image licenses.
