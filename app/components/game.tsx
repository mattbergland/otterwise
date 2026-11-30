"use client";

import Link from "next/link";
import { Fragment, useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import catalog from "../../data/articles.json";
import { daily } from "../../lib/catalog";
import {
  categoryUrl, completed, createAnswerIndex, displayDate, EMPTY_ROUND, groupCategories, judge,
  localDay, OUTCOMES, QUESTIONS, score, shareScore, summarize, type Article, type Attempt, type Round,
} from "../../lib/game";
import { useGameStore } from "./store";
import StatBlock from "./stat-block";

const articlesById = new Map(catalog.map((article) => [article.id, article]));
const answersFor = createAnswerIndex(catalog);

function CategoryClues({ categories, group }: { categories: string[]; group: boolean }) {
  const [expanded, setExpanded] = useState<string[]>([]);
  return (
    <div className="clues">
      {groupCategories(categories, group).map(([first, ...other], i) => (
        <Fragment key={first}>
          {i > 0 && <span className="separator" aria-hidden="true">✦</span>}
          <span>{first}</span>
          {expanded.includes(first) && other.map((category) => (
            <Fragment key={category}><span className="separator" aria-hidden="true">✦</span><span>{category}</span></Fragment>
          ))}
          {other.length > 0 && <button type="button" className="similar" aria-expanded={expanded.includes(first)}
            onClick={() => setExpanded(expanded.includes(first) ? expanded.filter((item) => item !== first) : [...expanded, first])}>
            {expanded.includes(first) ? "Hide similar" : `Show ${other.length} similar`}
          </button>}
        </Fragment>
      ))}
    </div>
  );
}

function CategoryLinks({ categories }: { categories: string[] }) {
  return <ul className="category-links">{categories.map((category) =>
    <li key={category}><a href={categoryUrl(category)} target="_blank" rel="noreferrer">{category}</a></li>,
  )}</ul>;
}

function ArticleDetails({ article, shortcut = false }: { article: Article; shortcut?: boolean }) {
  const image = article.image;
  return (
    <div className={image ? "article-details has-image" : "article-details"}>
      {image && <figure>
        {/* Wikipedia thumbnails vary in shape and are already resized by MediaWiki. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image.url} alt="" referrerPolicy="no-referrer" />
        <figcaption><a href={image.fileUrl} target="_blank" rel="noreferrer">Image source</a>
          {image.artist && <> · {image.artist}</>} · {image.licenseUrl
            ? <a href={image.licenseUrl} target="_blank" rel="noreferrer">{image.license}</a> : image.license}</figcaption>
      </figure>}
      <div><p>{article.extract}</p><a className="button wikipedia" href={article.url} target="_blank" rel="noreferrer">
        Open Wikipedia <span aria-hidden="true">↗</span>{shortcut && <kbd>W</kbd>}
      </a></div>
    </div>
  );
}

function Confetti() {
  return <div className="confetti" aria-hidden="true">{Array.from({ length: 40 }, (_, i) => (
    <i key={i} style={{
      "--x": `${(i * 47) % 100}%`, "--dx": `${(i * 61) % 180 - 90}px`,
      "--delay": `${i % 7 * 38}ms`, "--turn": `${(i * 97) % 720 - 360}deg`,
      "--particle": ["var(--accent)", "var(--ink)", "var(--warning)"][i % 3],
    } as CSSProperties} />
  ))}</div>;
}

function Results({ day, attempts, articles, animate }: { day: number; attempts: Attempt[]; articles: Article[]; animate: boolean }) {
  const { save, today } = useGameStore();
  const points = score(attempts);
  const share = shareScore(day, attempts, `${window.location.host}/game/${day}`);
  const [feedback, setFeedback] = useState("");
  const [shareable, setShareable] = useState(false);
  const [all, setAll] = useState(false);
  const [expanded, setExpanded] = useState<number[]>([]);
  const text = useRef<HTMLPreElement>(null);

  useEffect(() => setShareable(typeof navigator.share === "function"), []);

  async function copy() {
    try { await navigator.clipboard.writeText(share); setFeedback("Copied!"); }
    catch {
      const selection = window.getSelection();
      const range = document.createRange();
      if (selection && text.current) {
        range.selectNodeContents(text.current);
        selection.removeAllRanges();
        selection.addRange(range);
      }
      setFeedback("Score selected. Copy it from the share box.");
    }
  }

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (!event.ctrlKey && !event.altKey && !event.metaKey && event.key.toLowerCase() === "c" && !window.getSelection()?.toString()) {
        event.preventDefault();
        void copy();
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  });

  async function nativeShare() {
    try { await navigator.share({ text: share }); }
    catch (error) { if (!(error instanceof DOMException && error.name === "AbortError")) void copy(); }
  }

  return (
    <main id="content" className="shell results">
      {animate && points >= 8 && <Confetti />}
      <div className="results-header">
        <div><div className="eyebrow"><span className="signal" /> PUZZLE COMPLETE</div><h1>You scored <span>{points}<small>/{QUESTIONS}</small></span></h1></div>
        <div className="result-date mono"><b>DAY {day}</b><span>{displayDate(day)}</span></div>
      </div>
      <div className="result-grid">
        <section className="panel review">
          <div className="section-heading"><h2>Questions</h2><button type="button" className="text-button" onClick={() => {
            setExpanded(all ? [] : articles.map((article) => article.id)); setAll(!all);
          }}>{all ? "Collapse all" : "Expand all"}</button></div>
          {attempts.map((attempt, i) => {
            const article = articles[i];
            const open = expanded.includes(article.id);
            return <div key={article.id} className="review-row">
              <div className="review-line">
                <button type="button" aria-expanded={open} className={`review-toggle ${attempt.outcome}`} onClick={() => {
                  const next = open ? expanded.filter((id) => id !== article.id) : [...expanded, article.id];
                  setExpanded(next); setAll(next.length === articles.length);
                }}>
                  <span className="result-icon" aria-label={OUTCOMES[attempt.outcome].label}>{OUTCOMES[attempt.outcome].icon}</span>
                  <span><strong>{article.title}</strong><small>Q{i + 1} · {attempt.guess ? `✎ ${attempt.guess}` : "Skipped"}</small></span>
                  <span className="chevron" aria-hidden="true">{open ? "−" : "+"}</span>
                </button>
                <a className="wiki-small" href={article.url} target="_blank" rel="noreferrer" aria-label={`Open ${article.title} on Wikipedia`}>↗</a>
              </div>
              {open && <div className="review-details"><ArticleDetails article={article} /><CategoryLinks categories={article.categories} /></div>}
            </div>;
          })}
        </section>
        <div className="result-aside">
          <section className="panel padded"><h2 className="section-label">Your stats</h2><StatBlock stats={summarize(save.days, today ?? day)} /></section>
          <section className="panel padded">
            <h2 className="section-label">Share your score</h2>
            <pre ref={text} className="share-text">{share}</pre>
            <div className="button-row"><button className="button primary" onClick={copy}>Copy <kbd>C</kbd></button>
              {shareable && <button className="button" onClick={nativeShare}>Share ↗</button>}</div>
            <p className="legend">{OUTCOMES.correct.emoji} correct · {OUTCOMES.close.emoji} close enough · {OUTCOMES.wrong.emoji} missed</p>
            <p className="share-feedback" role="status">{feedback}</p>
          </section>
        </div>
      </div>
      <section className="more">
        <h2 className="section-label">More Otterwise</h2>
        <div className="button-row">{day > 1 && <Link className="button" href={`/game/${day - 1}`}>← Previous day</Link>}
          <Link className="button" href="/archive">Archive</Link><Link className="button" href="/stats">Stats</Link></div>
        <p className="muted">New questions at midnight, local time.</p>
      </section>
    </main>
  );
}

function RoundView({ day }: { day: number }) {
  const { save, update } = useGameStore();
  const round = save.days[day] ?? EMPTY_ROUND;
  const { attempts, reveal } = round;
  const articles = daily(day).map(({ id }) => articlesById.get(id)!);
  const index = attempts.length - Number(reveal);
  const article = articles[index];
  const attempt = attempts[index];
  const finished = completed(round);
  const [value, setValue] = useState("");
  const [suggest, setSuggest] = useState(false);
  const [animate, setAnimate] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);
  const confirmation = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (suggest) confirmation.current?.focus();
    else if (reveal) nextButton.current?.focus({ preventScroll: true });
    else if (!finished && save.settings.focus && window.matchMedia("(pointer: fine)").matches) input.current?.focus({ preventScroll: true });
  }, [index, reveal, finished, suggest, save.settings.focus]);

  function changeRound(transform: (round: Round) => Round) {
    update((before) => {
      const active = before.days[day] ?? EMPTY_ROUND;
      return { ...before, days: { ...before.days, [day]: transform(active) } };
    });
  }

  function record(item: Omit<Attempt, "articleId">) {
    changeRound((current) => current.reveal || completed(current) || current.attempts.length !== index ? current : {
      ...current, attempts: [...current.attempts, { ...item, articleId: article.id }], reveal: true,
    });
    setSuggest(false);
  }

  function guess(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const answer = value.trim();
    if (!answer || suggest) return;
    const result = judge(answer, answersFor(article));
    if (result === "suggest") setSuggest(true);
    else record({ guess: answer, outcome: result });
  }

  function closeEnough() {
    changeRound((current) => current.reveal && (current.attempts.at(-1)?.outcome === "wrong" || current.attempts.at(-1)?.outcome === "skipped")
      ? { ...current, attempts: [...current.attempts.slice(0, -1), { ...current.attempts.at(-1)!, outcome: "close" }] }
      : current);
    nextButton.current?.focus({ preventScroll: true });
  }

  function next() {
    setValue("");
    const done = attempts.length === QUESTIONS;
    if (done) setAnimate(save.settings.animation);
    changeRound((current) => current.reveal ? {
      ...current, reveal: false, finishedOn: done ? Math.max(day, localDay()) : null,
    } : current);
    window.scrollTo(0, 0);
  }

  useEffect(() => {
    function keys(event: KeyboardEvent) {
      if (finished || event.altKey || event.metaKey || event.repeat || event.isComposing) return;
      const key = event.key.toLowerCase();
      const editing = event.target instanceof HTMLElement && (["INPUT", "TEXTAREA"].includes(event.target.tagName) || event.target.isContentEditable);
      if (!reveal && !suggest && key === "enter" && event.ctrlKey) {
        event.preventDefault(); record({ guess: "", outcome: "skipped" });
      } else if (reveal && !event.ctrlKey && !editing) {
        if (key === "c" && ["wrong", "skipped"].includes(attempt.outcome)) { event.preventDefault(); closeEnough(); }
        if (key === "w") { event.preventDefault(); window.open(article.url, "_blank", "noopener,noreferrer"); }
        if (key === "enter" && !(event.target instanceof Element && event.target.closest("button,a,summary"))) { event.preventDefault(); next(); }
      }
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  });

  if (finished) return <Results day={day} attempts={attempts} articles={articles} animate={animate} />;
  const remaining = QUESTIONS - (index + 1);

  return (
    <main id="content" className="shell quiz">
      <div className="quiz-meta mono">
        <span><b>Q{index + 1}</b><i> · </i>{QUESTIONS}</span>
        <span><b>Day {day}</b><i> · </i>{displayDate(day)}</span>
        <span>Score<i> · </i><b aria-live="polite">{score(attempts)}</b></span>
      </div>
      <div className="progress" aria-label={`Question ${index + 1} of ${QUESTIONS}`}>
        {articles.map((entry, i) => <i key={entry.id} className={attempts[i]?.outcome ?? (i === index ? "current" : "")} />)}
      </div>
      {reveal ? (
        <section className="panel quiz-panel reveal" aria-label="Answer">
          <div className={`answer-banner ${attempt.outcome}`}>
            <span className="result-icon" aria-hidden="true">{OUTCOMES[attempt.outcome].icon}</span>
            <div><span className="eyebrow">{OUTCOMES[attempt.outcome].label}</span><h1>{article.title}</h1></div>
          </div>
          <div className="reveal-body">
            {attempt.guess ? <p className="your-guess">You guessed <strong>{attempt.guess}</strong></p> : <p className="your-guess">You skipped this one.</p>}
            <ArticleDetails article={article} shortcut />
            <CategoryLinks categories={article.categories} />
            <div className="reveal-actions">
              {["wrong", "skipped"].includes(attempt.outcome) && <button className="button close-button" onClick={closeEnough}>≈ Close enough <kbd>C</kbd></button>}
              <button ref={nextButton} className="button primary" onClick={next}>{remaining ? "Next" : "Results"} <span aria-hidden="true">→</span><kbd>↵</kbd></button>
            </div>
          </div>
        </section>
      ) : (
        <section className="panel quiz-panel">
          <div className="question-body">
            <h1 className="eyebrow"><span className="signal" /> Guess the article from its categories</h1>
            <CategoryClues key={article.id} categories={article.categories} group={save.settings.group} />
          </div>
          <form className="guess-form" onSubmit={guess}>
            <label className="sr-only" htmlFor="guess">Guess the article title</label>
            <input ref={input} id="guess" type="text" maxLength={160} placeholder="Type the article title…" autoCapitalize="none" autoComplete="off" enterKeyHint="go"
              value={value} onChange={(event) => { setSuggest(false); setValue(event.target.value); }} />
            {!suggest && <div className="guess-actions">
              <button type="button" className="button" onClick={() => record({ guess: "", outcome: "skipped" })}>Skip <kbd>Ctrl ↵</kbd></button>
              <button type="submit" className="button primary" disabled={!value.trim()}>Guess <kbd>↵</kbd></button>
            </div>}
            {suggest && <div className="suggestion" role="group" aria-label="Confirm your guess">
              <p>Did you mean <strong>{article.title}</strong>?</p>
              <div className="button-row"><button ref={confirmation} type="button" className="button primary" onClick={() => record({ guess: value.trim(), outcome: "correct" })}>Yes</button>
                <button type="button" className="button" onClick={() => record({ guess: value.trim(), outcome: "wrong" })}>No</button></div>
            </div>}
          </form>
        </section>
      )}
      <div className="quiz-foot mono"><span>{remaining} QUESTION{remaining === 1 ? "" : "S"} AFTER THIS</span><Link href="/help">Keyboard shortcuts ↗</Link></div>
    </main>
  );
}

export default function Game({ requestedDay }: { requestedDay: string }) {
  const { today } = useGameStore();
  if (today === null) return <main id="content" className="shell quiz"><p role="status" className="eyebrow">Loading puzzle…</p></main>;
  const day = requestedDay === "today" ? today : /^\d+$/.test(requestedDay) ? Number(requestedDay) : 0;
  if (!Number.isSafeInteger(day) || day < 1 || day > today) {
    return <main id="content" className="shell standard-page"><h1>Puzzle unavailable</h1>
      <p>{today < 1 ? `Otterwise starts ${displayDate(1, true)}.` : "This puzzle hasn’t been published. Try today's puzzle or visit the archive."}</p>
      {today >= 1 && <Link className="button primary" href="/game/today">Play today →</Link>}</main>;
  }
  return <RoundView day={day} key={day} />;
}
