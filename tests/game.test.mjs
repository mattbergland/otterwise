import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  completed, createAnswerIndex, createSchedule, dateForDay, DAY_ONE, dayForDate, groupCategories,
  judge, localDay, normalize, parseSave, score, shareScore, summarize,
} from "../lib/game.ts";

const catalog = JSON.parse(readFileSync(new URL("../data/articles.json", import.meta.url), "utf8"));
const clueAudit = JSON.parse(readFileSync(new URL("../data/clue-audit.json", import.meta.url), "utf8"));
const scheduleMetadata = JSON.parse(readFileSync(new URL("../data/schedule.json", import.meta.url), "utf8"));
const published = JSON.parse(readFileSync(new URL("../data/published-days.json", import.meta.url), "utf8"));

test("the catalog and daily schedule stay balanced and use the whole catalog before repeating", () => {
  assert.ok(catalog.length >= 400);
  assert.ok(catalog.every(({ categories, extract }) => categories.length >= 4 && extract));
  assert.deepEqual(scheduleMetadata, catalog.map(({ id, topic, difficulty }) => ({ id, topic, difficulty })));
  const opening = [60903, 26086272, 24893, 45210316, 3228403, 370229, 63569, 25523630, 9815, 16225];
  assert.deepEqual(DAY_ONE, opening);
  const schedule = createSchedule(catalog, published);
  const reversed = createSchedule([...catalog].reverse(), published);
  assert.deepEqual(schedule(1).map(({ id }) => id), opening);
  assert.equal(new Set(catalog.map(({ topic }) => topic)).size, 10);
  const acrossDays = [];
  const fullDays = Math.floor(catalog.length / 10);
  for (let day = 1; day <= Math.max(365, fullDays + 1); day++) {
    const puzzle = schedule(day);
    assert.equal(puzzle.length, 10);
    assert.equal(new Set(puzzle.map(({ id }) => id)).size, 10);
    if (day <= fullDays) {
      assert.ok(new Set(puzzle.map(({ topic }) => topic)).size >= 5);
      assert.ok(new Set(puzzle.map(({ difficulty }) => difficulty)).size >= 2);
    }
    assert.deepEqual(puzzle.map(({ id }) => id), reversed(day).map(({ id }) => id));
    acrossDays.push(...puzzle.map(({ id }) => id));
  }
  assert.deepEqual(new Set(acrossDays.slice(0, catalog.length)), new Set(catalog.map(({ id }) => id)));
  assert.deepEqual(acrossDays.slice(0, published.length), published);
  assert.deepEqual(acrossDays.slice(catalog.length, catalog.length + 10), opening.slice(0, acrossDays.length - catalog.length));
});

test("a catalog release keeps every published slot and uses additions only in future rounds", () => {
  const original = Array.from({ length: 28 }, (_, id) => ({
    id, topic: ["A", "B", "C", "D"][id % 4], difficulty: id % 3 + 1,
  }));
  const daily = createSchedule(original);
  const played = [1, 2].flatMap((day) => daily(day).map(({ id }) => id));
  const additions = Array.from({ length: 13 }, (_, index) => ({
    id: 100 + index, topic: ["B", "C"][index % 2], difficulty: index % 3 + 1,
  }));
  const expanded = createSchedule([...additions, ...original], played);
  assert.deepEqual([1, 2].flatMap((day) => expanded(day).map(({ id }) => id)), played);
  const queue = [3, 4, 5].flatMap((day) => expanded(day).map(({ id }) => id));
  assert.ok(additions.every(({ id }) => queue.slice(0, 21).includes(id)));
  assert.equal(new Set([...played, ...queue.slice(0, 21)]).size, 41);
});

test("smaller tracks are spread across the cycle and a partial final day never skips articles", () => {
  const catalog = Array.from({ length: 46 }, (_, id) => ({
    id, topic: id < 34 ? "Large" : id < 42 ? "Medium" : "Small", difficulty: id % 3 + 1,
  }));
  const schedule = createSchedule(catalog);
  const days = Array.from({ length: 5 }, (_, index) => schedule(index + 1));
  assert.ok(days.slice(0, 4).every((day) => new Set(day.map(({ topic }) => topic)).size === 3));
  const ids = days.flat().map(({ id }) => id);
  assert.equal(new Set(ids.slice(0, 46)).size, 46);
  assert.deepEqual(ids.slice(46), ids.slice(0, 4));
});

test("published clues have a unique Wikipedia match and enough specific categories", () => {
  assert.equal(Object.keys(clueAudit).length, catalog.length);
  for (const { id, title, categories } of catalog) {
    const { sizes, specificity, intersection, quality, nearMisses, guessability } = clueAudit[id];
    assert.ok(categories.length >= 5 && categories.length <= 8, title);
    assert.equal(new Set(categories).size, categories.length, title);
    assert.equal(sizes.length, categories.length, title);
    assert.ok(sizes.every((size) => Number.isInteger(size) && size > 0 && size <= 500), title);
    assert.ok(sizes.filter((size) => size <= 150).length >= 3, title);
    const score = [...sizes].sort((a, b) => a - b).slice(0, 4).reduce((sum, size) => sum + 1 / Math.log1p(size), 0);
    assert.ok(score >= 0.82, title);
    assert.equal(specificity, Math.round(score * 10_000) / 10_000, title);
    assert.deepEqual(intersection, [id], title);
    assert.ok(quality.facets.length >= 2 && quality.families >= 3, title);
    assert.ok(quality.maxStemCount <= 2 && quality.redundancy <= 0.24, title);
    assert.ok(Object.keys(quality.defining).length && quality.substantive >= Math.ceil(categories.length / 2), title);
    assert.ok(nearMisses.remaining.every((id) => nearMisses.alternatives.some((alt) => alt.id === id && !alt.competitive)), title);
    assert.ok(guessability.rank >= 1 && guessability.rank <= 3, title);
    assert.equal(guessability.guesses.length, 5, title);
  }
  assert.ok(!catalog.some(({ title }) => ["Artificial intelligence", "Spotify Wrapped"].includes(title)));
  assert.ok(!catalog.some(({ title }) => title === "IBM System/360"));
  const softBank = catalog.find(({ title }) => title === "SoftBank Group");
  assert.ok(softBank?.categories.some((category) => /holding companies/i.test(category)));
  assert.equal(judge("SoftBank Corp.", createAnswerIndex(catalog)(softBank)), "correct");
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

test("only attempts tied to the current puzzle survive a catalog change", () => {
  const round = (attempts) => ({ attempts, reveal: true, finishedOn: null });
  const first = { guess: "Unix", outcome: "correct", articleId: 100 };
  const second = { guess: "Wrong", outcome: "wrong", articleId: 200 };
  const settings = { focus: false, group: false, animation: true };
  const legacy = { guess: "", outcome: "skipped" };
  const source = { settings, days: { 1: round([first, second]), 2: round([legacy]), 3: round([first]) } };
  const puzzle = (day) => day === 3 ? [{ id: 100 }, { id: 200 }] : [{ id: 200 }, { id: 100 }];
  assert.deepEqual(parseSave(JSON.stringify(source), puzzle), { settings, days: { 3: source.days[3] } });
  assert.throws(() => parseSave(JSON.stringify({ settings, days: { 1: round([{ ...first, articleId: -1 }]) } }), puzzle),
    /Invalid Otterwise guess/);
});
