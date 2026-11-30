import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  completed, createAnswerIndex, createSchedule, dateForDay, dayForDate, groupCategories,
  judge, localDay, normalize, parseSave, score, shareScore, summarize,
} from "../lib/game.ts";

const catalog = JSON.parse(readFileSync(new URL("../data/articles.json", import.meta.url), "utf8"));
const clueAudit = JSON.parse(readFileSync(new URL("../data/clue-audit.json", import.meta.url), "utf8"));

test("the catalog and daily schedule cover ten topics with mixed difficulty for a year", () => {
  assert.ok(catalog.length >= 400);
  assert.ok(catalog.every(({ categories, extract }) => categories.length >= 4 && extract));
  const schedule = createSchedule(catalog);
  const reversed = createSchedule([...catalog].reverse());
  for (let day = 1; day <= 365; day++) {
    const puzzle = schedule(day);
    assert.equal(puzzle.length, 10);
    assert.equal(new Set(puzzle.map(({ topic }) => topic)).size, 10);
    assert.ok(new Set(puzzle.map(({ difficulty }) => difficulty)).size >= 2);
    assert.deepEqual(puzzle.map(({ id }) => id), reversed(day).map(({ id }) => id));
    if (day > 1) assert.ok(puzzle.every((article) => !schedule(day - 1).includes(article)));
  }
});

test("published clues have a unique Wikipedia match and enough specific categories", () => {
  assert.equal(Object.keys(clueAudit).length, catalog.length);
  for (const { id, title, categories } of catalog) {
    const { sizes, specificity, intersection } = clueAudit[id];
    assert.ok(categories.length >= 4 && categories.length <= 8, title);
    assert.equal(new Set(categories).size, categories.length, title);
    assert.equal(sizes.length, categories.length, title);
    assert.ok(sizes.every((size) => Number.isInteger(size) && size > 0 && size <= 500), title);
    assert.ok(sizes.filter((size) => size <= 150).length >= 3, title);
    const score = [...sizes].sort((a, b) => a - b).slice(0, 4).reduce((sum, size) => sum + 1 / Math.log1p(size), 0);
    assert.ok(score >= 0.82, title);
    assert.equal(specificity, Math.round(score * 10_000) / 10_000, title);
    assert.deepEqual(intersection, [id], title);
  }
  assert.ok(!catalog.some(({ title }) => ["Artificial intelligence", "Spotify Wrapped"].includes(title)));
});

test("Day 1 starts at local midnight on November 30", () => {
  assert.equal(localDay(new Date(2026, 10, 29, 23, 59)), 0);
  assert.equal(localDay(new Date(2026, 10, 30)), 1);
  assert.equal(localDay(new Date(2026, 11, 1)), 2);
  assert.equal(dayForDate(dateForDay(365)), 365);
});

test("aliases, accents, brackets, numeric checks and confirmation", () => {
  assert.equal(normalize("  Évariste (scientist [French]) Galois "), "evariste galois");
  assert.equal(judge("Pi", new Set(["π", "pi"])), "correct");
  assert.equal(judge("Playstation 3", new Set(["playstation 2"])), "wrong");
  assert.equal(judge("c", new Set(["c++"])), "wrong");
  assert.equal(judge("playstaton 2", new Set(["playstation 2"])), "suggest");
  assert.equal(judge("the matrix [1999]", new Set(["the matrix"])), "correct");
});

test("only an unambiguous surname is added to an individual's answers", () => {
  const ada = { id: 1, title: "Ada Lovelace", aliases: [], topic: "People", categories: [] };
  const steve = { ...ada, id: 2, title: "Steve Jobs", aliases: ["Jobs"] };
  const another = { ...ada, id: 3, title: "Pat Jobs" };
  const index = createAnswerIndex([ada, steve, another]);
  assert.ok(index(ada).has("lovelace"));
  assert.ok(!index(steve).has("jobs"));
});

test("repeating clues remain available in expandable groups", () => {
  const categories = ["Computer scientists in England", "Computer scientists in Germany", "Computer chess"];
  assert.deepEqual(groupCategories(categories, true), [categories.slice(0, 2), categories.slice(2)]);
  assert.deepEqual(groupCategories(categories, false), categories.map((category) => [category]));
});

test("half-point results, share rows, and on-time-only streaks", () => {
  const attempts = ["correct", "close", "wrong", ...Array(7).fill("skipped")].map((outcome) => ({ outcome, guess: "" }));
  assert.equal(score(attempts), 1.5);
  assert.match(shareScore(2, attempts, "example.com/game/2"), /^Otterwise · example\.com\/game\/2\n#2 – 1.5\/10\n🦦🐚🐟🐟🐟\n🐟🐟🐟🐟🐟$/u);
  const round = (finishedOn) => ({ attempts, finishedOn, reveal: false });
  assert.ok(completed(round(3)));
  assert.equal(completed({ attempts, reveal: true, finishedOn: null }), false);
  const stats = summarize({ 1: round(1), 2: round(2), 3: round(5), 4: round(4) }, 5);
  assert.equal(stats.played, 4);
  assert.equal(stats.streak, 1);
  assert.equal(stats.bestStreak, 2);
  assert.equal(stats.answered, 12);
  assert.equal(stats.distribution[3], 4);
});

test("save imports retain valid in-progress games and reject invalid round state", () => {
  const source = { days: { 1: { attempts: [{ guess: "", outcome: "skipped" }], reveal: true, finishedOn: null } }, settings: { focus: false, group: true, animation: true } };
  assert.deepEqual(parseSave(JSON.stringify(source)), source);
  source.days[1].reveal = false;
  source.days[1].finishedOn = 1;
  assert.throws(() => parseSave(JSON.stringify(source)), /Invalid Otterwise round/);
});
