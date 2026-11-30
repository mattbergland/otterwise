"use client";

import Link from "next/link";
import { OUTCOMES, summarize, type Outcome } from "../../lib/game";
import StatBlock from "./stat-block";
import { useGameStore } from "./store";

export default function Stats() {
  const { today, save } = useGameStore();
  const stats = summarize(save.days, today ?? 0);
  const total = stats.answered + stats.counts.skipped;
  const max = Math.max(1, ...stats.distribution);
  return (
    <main id="content" className="shell standard-page">
      <div className="page-intro"><div className="eyebrow"><span className="signal" /> YOUR RECORD</div><h1>Stats</h1>
        <p>Your scores and streaks are stored in this browser.</p></div>
      <div className="stats-panels">
        <section className="panel padded"><h2 className="section-label">Your puzzles</h2><StatBlock stats={stats} /></section>
        <section className="panel padded">
          <h2 className="section-label">Answers</h2>
          <dl className="outcome-stats"><div><dt>Answered</dt><dd>{stats.answered}</dd></div>
            {(Object.keys(stats.counts) as Outcome[]).map((outcome) => (
              <div key={outcome}><dt><span className={`result-icon ${outcome}`}>{OUTCOMES[outcome].icon}</span> {OUTCOMES[outcome].label}</dt>
                <dd>{stats.counts[outcome]} <small>{total ? Math.round(100 * stats.counts[outcome] / total) : 0}%</small></dd></div>
            ))}
          </dl>
        </section>
      </div>
      <section className="panel padded distribution">
        <h2 className="section-label">Score distribution</h2>
        {stats.played ? <div className="bars">{stats.distribution.map((count, index) => (
          <div key={index} className="bar-track" aria-label={`${index / 2} points: ${count} puzzles`}>
            <span>{index / 2}</span><i style={{ width: count ? `${count / max * 100}%` : "0" }} /><b>{count}</b>
          </div>
        ))}</div> : <p className="muted">Finish a puzzle to see your scores here.</p>}
      </section>
      <div className="button-row page-actions"><Link href="/game/today" className="button primary">Play today →</Link><Link href="/settings" className="button">Export or import stats</Link></div>
    </main>
  );
}
