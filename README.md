# Otterwise

A daily Wikipedia category guessing game about software, AI, mathematics, venture capital, and the history and culture of tech. Inspired by [Catfishing](https://catfishing.net/).

## Run locally

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Run `npm test`, `npm run typecheck`, and `npm run build` to verify. No accounts, environment variables, or database are required. Stats are stored in the browser and can be exported in Settings.

## Catalog

`data/titles.txt` is the curated list of article candidates, grouped by theme and difficulty. Run `npm run data` to rebuild `data/articles.json` with public Wikipedia and Wikidata APIs. Hidden, maintenance, and title-repeating categories are removed. Eligible articles have at least four clues. The export includes English Wikidata aliases, main-namespace Wikipedia redirects, and freely licensed thumbnails with credit metadata when available.

Day 1 is November 30, 2026 in the browser's local time. Each day draws one article from each of ten seeded topic tracks and mixes difficulties. Tracks rotate without repeating within their cycle, so the schedule never runs out. Changing the inputs or scheduling seed can change previously published puzzles; treat the active catalog as a release artifact.

Article text and categories are provided by Wikipedia contributors under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Extracts are shortened. See individual thumbnail credits for image licenses.
