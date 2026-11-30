export const QUESTIONS = 10;
const DAY_MS = 86_400_000;
const LAUNCH = Date.UTC(2026, 10, 30);

export interface Article {
  id: number;
  title: string;
  aliases: string[];
  topic: string;
  difficulty: number;
  categories: string[];
  extract: string;
  url: string;
  image?: { url: string; artist: string; license: string; licenseUrl: string; fileUrl: string };
}

export type Outcome = "correct" | "close" | "wrong" | "skipped";
export interface Attempt { guess: string; outcome: Outcome; articleId?: number }
export interface Round { attempts: Attempt[]; reveal: boolean; finishedOn: number | null }
export interface Settings { animation: boolean; group: boolean; focus: boolean }
export interface Save { days: Record<string, Round>; settings: Settings }
export const DEFAULT_SETTINGS: Settings = { animation: true, group: true, focus: true };
export const EMPTY_ROUND: Round = { attempts: [], reveal: false, finishedOn: null };
export const EMPTY_SAVE: Save = { days: {}, settings: DEFAULT_SETTINGS };

export function localDay(now = new Date()) {
  return 1 + Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - LAUNCH) / DAY_MS);
}

export function dateForDay(day: number) {
  return new Date(LAUNCH + (day - 1) * DAY_MS);
}

export function dayForDate(date: Date) {
  return 1 + Math.round((date.getTime() - LAUNCH) / DAY_MS);
}

export function displayDate(day: number, long = false) {
  return dateForDay(day).toLocaleDateString("en-US", {
    timeZone: "UTC", month: long ? "long" : "short", day: "numeric", year: "numeric",
  });
}

function hash(value: string) {
  let state = 2166136261;
  for (let i = 0; i < value.length; i++) state = Math.imul(state ^ value.charCodeAt(i), 16777619);
  state ^= state >>> 16;
  state = Math.imul(state, 0x85ebca6b);
  state ^= state >>> 13;
  return state >>> 0;
}

export function createSchedule<T extends Pick<Article, "id" | "topic" | "difficulty">>(articles: T[]) {
  const topics = [...new Set(articles.map((article) => article.topic))].sort();
  const tracks = topics.map((topic, track) => {
    const buckets = [1, 2, 3].map((difficulty) => articles
      .filter((article) => article.topic === topic && article.difficulty === difficulty)
      .sort((a, b) => hash(`catalog-v1:${a.id}`) - hash(`catalog-v1:${b.id}`) || a.id - b.id));
    const result: T[] = [];
    while (buckets.some((bucket) => bucket.length)) {
      const offset = (track + result.length) % buckets.length;
      for (let i = 0; i < buckets.length; i++) {
        const item = buckets[(offset + i) % buckets.length].shift();
        if (item) { result.push(item); break; }
      }
    }
    return result;
  });
  return (day: number) => tracks
    .map((track) => track[(day - 1) % track.length])
    .sort((a, b) => a.difficulty - b.difficulty || hash(`${day}:${a.id}`) - hash(`${day}:${b.id}`));
}

export function normalize(value: string) {
  let prior: string;
  do {
    prior = value;
    value = value.replace(/\([^()]*\)|\[[^\[\]]*\]|\{[^{}]*\}/g, " ");
  } while (value !== prior);
  return value.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/['’]/g, "").replace(/[^\p{L}\p{N}+#*=&]+/gu, " ").trim();
}

function surname(article: Article) {
  if (article.topic !== "People" && !article.categories.some((category) => /\b(?:births|deaths|living people)$/i.test(category))) return "";
  const parts = normalize(article.title).split(" ").filter(Boolean);
  if (parts.length < 2) return "";
  if (/^(?:jr|sr|ii|iii|iv)$/.test(parts.at(-1)!)) parts.pop();
  return parts.at(-1) ?? "";
}

export function createAnswerIndex(articles: Article[]) {
  const lastNames = new Map<string, number>();
  const titles = new Map<string, Set<number>>();
  for (const article of articles) {
    const last = surname(article);
    if (last) lastNames.set(last, (lastNames.get(last) ?? 0) + 1);
    for (const alias of [article.title, ...article.aliases]) {
      const name = normalize(alias);
      if (!name) continue;
      const matches = titles.get(name) ?? new Set<number>();
      matches.add(article.id);
      titles.set(name, matches);
    }
  }
  return (article: Article) => {
    const last = surname(article);
    const canonical = normalize(article.title);
    const names = new Set([canonical, ...article.aliases.map(normalize)]);
    if (last && lastNames.get(last) === 1 && [...(titles.get(last) ?? [])].every((id) => id === article.id)) names.add(last);
    if (last && last !== canonical && lastNames.get(last) !== 1) names.delete(last);
    names.delete("");
    return names;
  };
}

function distance(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 0; i < a.length; i++) {
    const next = [i + 1];
    for (let j = 0; j < b.length; j++) {
      next.push(Math.min(row[j + 1] + 1, next[j] + 1, row[j] + Number(a[i] !== b[j])));
    }
    row = next;
  }
  return row[b.length];
}

export function judge(guess: string, answers: Set<string>) {
  const value = normalize(guess);
  if (answers.has(value)) return "correct";
  const numbers = (text: string) => (text.match(/\d+/g) ?? []).join(",");
  for (const answer of answers) {
    const limit = Math.min(value.length, answer.length) >= 10 ? 2 : Math.min(value.length, answer.length) >= 5 ? 1 : 0;
    if (limit && value.replace(/[^+#*=&]/g, "") === answer.replace(/[^+#*=&]/g, "") &&
        Math.abs(value.length - answer.length) <= limit &&
        numbers(value) === numbers(answer) && distance(value, answer) <= limit) return "suggest";
  }
  return "wrong";
}

export function score(attempts: Attempt[]) {
  return attempts.reduce((sum, item) => sum + (item.outcome === "correct" ? 1 : item.outcome === "close" ? 0.5 : 0), 0);
}

export function completed(round: Round) {
  return round.finishedOn !== null && round.attempts.length === QUESTIONS && !round.reveal;
}

export const OUTCOMES = {
  correct: { emoji: "🦦", icon: "✓", label: "Correct" },
  close: { emoji: "🐚", icon: "≈", label: "Close enough" },
  wrong: { emoji: "🐟", icon: "×", label: "Incorrect" },
  skipped: { emoji: "🐟", icon: "—", label: "Skipped" },
} as const;

export function shareScore(day: number, attempts: Attempt[], url: string) {
  const points = score(attempts);
  const emoji = attempts.map(({ outcome }) => OUTCOMES[outcome].emoji);
  return `Otterwise · ${url}\n#${day} – ${points}/${QUESTIONS}${points >= 8 ? " 🎉" : ""}\n${emoji.slice(0, 5).join("")}\n${emoji.slice(5).join("")}`;
}

export function summarize(days: Save["days"], today: number) {
  const rounds = Object.entries(days).filter(([day, round]) => +day <= today && completed(round));
  const playedOnTime = new Set(rounds.filter(([day, round]) => +day === round.finishedOn).map(([day]) => +day));
  let cursor = playedOnTime.has(today) ? today : today - 1;
  while (playedOnTime.has(cursor)) cursor--;
  const streak = (playedOnTime.has(today) ? today : today - 1) - cursor;
  let bestStreak = 0;
  for (const start of playedOnTime) {
    if (playedOnTime.has(start - 1)) continue;
    let end = start;
    while (playedOnTime.has(end)) end++;
    bestStreak = Math.max(bestStreak, end - start);
  }
  const counts: Record<Outcome, number> = { correct: 0, close: 0, wrong: 0, skipped: 0 };
  const distribution = Array.from({ length: QUESTIONS * 2 + 1 }, () => 0);
  let best = -1;
  let bestDay = 0;
  let total = 0;
  for (const [day, round] of rounds) {
    const points = score(round.attempts);
    if (points > best || (points === best && +day < bestDay)) {
      best = points;
      bestDay = +day;
    }
    total += points;
    distribution[points * 2]++;
    for (const attempt of round.attempts) counts[attempt.outcome]++;
  }
  return {
    played: rounds.length, streak, bestStreak, best: Math.max(0, best), bestDay,
    average: rounds.length ? total / rounds.length : 0,
    answered: counts.correct + counts.wrong + counts.close,
    counts, distribution,
  };
}

export function categoryUrl(name: string) {
  return `https://en.wikipedia.org/wiki/Category:${encodeURIComponent(name.replaceAll(" ", "_"))}`;
}

export function groupCategories(categories: string[], enabled: boolean) {
  const groups: string[][] = [];
  for (const category of categories) {
    const words = category.toLowerCase().split(" ");
    const near = enabled && words.length >= 3 && groups.find(([first]) => {
      const previous = first.toLowerCase().split(" ");
      const prefix = previous.findIndex((word, index) => word !== words[index]);
      return prefix >= 2 && prefix >= Math.max(previous.length, words.length) - 2;
    });
    if (near) near.push(category);
    else groups.push([category]);
  }
  return groups;
}

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseSave(text: string, puzzleForDay?: (day: number) => readonly Pick<Article, "id">[]): Save {
  const source: unknown = JSON.parse(text);
  if (!object(source) || !object(source.days) || !object(source.settings)) throw new Error("Invalid Otterwise save");
  const settings = { ...DEFAULT_SETTINGS };
  for (const key of Object.keys(settings) as (keyof Settings)[]) {
    const value = source.settings[key];
    if (typeof value === "boolean") settings[key] = value;
  }
  const days: Save["days"] = {};
  for (const [day, round] of Object.entries(source.days)) {
    if (!/^[1-9]\d*$/.test(day) || !object(round) || !Array.isArray(round.attempts) || round.attempts.length > QUESTIONS ||
        typeof round.reveal !== "boolean" ||
        !(round.finishedOn === null || (typeof round.finishedOn === "number" && Number.isSafeInteger(round.finishedOn) && round.finishedOn >= +day)) ||
        (round.reveal && (!round.attempts.length || round.finishedOn !== null)) ||
        (round.attempts.length === QUESTIONS && !round.reveal && round.finishedOn === null) ||
        (round.finishedOn !== null && round.attempts.length !== QUESTIONS)) throw new Error("Invalid Otterwise round");
    const attempts: Attempt[] = round.attempts.map((attempt: unknown) => {
      if (!object(attempt) || typeof attempt.guess !== "string" || typeof attempt.outcome !== "string" ||
          !Object.hasOwn(OUTCOMES, attempt.outcome) ||
          (attempt.articleId !== undefined && (typeof attempt.articleId !== "number" ||
            !Number.isSafeInteger(attempt.articleId) || attempt.articleId < 1))) throw new Error("Invalid Otterwise guess");
      return {
        guess: attempt.guess.slice(0, 160), outcome: attempt.outcome as Outcome,
        ...(attempt.articleId !== undefined && { articleId: attempt.articleId }),
      };
    });
    if (puzzleForDay && attempts.length) {
      const puzzle = puzzleForDay(Number(day));
      if (attempts.some((attempt, index) => attempt.articleId !== puzzle[index]?.id)) continue;
    }
    days[day] = { attempts, reveal: round.reveal, finishedOn: round.finishedOn };
  }
  return { days, settings };
}
