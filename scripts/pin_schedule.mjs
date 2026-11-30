import { readFileSync, writeFileSync } from "node:fs";
import { createSchedule, dayForDate, QUESTIONS } from "../lib/game.ts";

const input = process.argv[2];
if (process.argv.length !== 3 || !/^\d{4}-\d{2}-\d{2}$/.test(input)) {
  throw new Error("Usage: node --experimental-strip-types scripts/pin_schedule.mjs YYYY-MM-DD");
}
const date = new Date(`${input}T00:00:00Z`);
if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== input) throw new Error("Invalid published date");
const metadata = JSON.parse(readFileSync(new URL("../data/schedule.json", import.meta.url), "utf8"));
const path = new URL("../data/published-days.json", import.meta.url);
const published = JSON.parse(readFileSync(path, "utf8"));
const through = dayForDate(date);
if (through * QUESTIONS > metadata.length) throw new Error("Cannot freeze more unique rounds than the old catalog contains");
const daily = createSchedule(metadata, published);
for (let day = published.length / QUESTIONS + 1; day <= through; day++) {
  published.push(...daily(day).map(({ id }) => id));
}
writeFileSync(path, JSON.stringify(published) + "\n");
console.log(`Pinned ${published.length / QUESTIONS} published day(s).`);
