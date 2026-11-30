"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { completed, dateForDay, dayForDate, displayDate, score } from "../../lib/game";
import { useGameStore } from "./store";

function monthOffset(date: Date) {
  return date.getUTCFullYear() * 12 + date.getUTCMonth();
}

function monthDate(offset: number) {
  return new Date(Date.UTC(Math.floor(offset / 12), offset % 12, 1));
}

export default function Archive() {
  const { today, save } = useGameStore();
  const router = useRouter();
  const [selected, setSelected] = useState<number | null>(null);
  if (today === null || today < 1) return <main id="content" className="shell standard-page"><h1>Archive</h1><p>No past puzzles yet.</p></main>;
  const first = monthOffset(dateForDay(1));
  const last = monthOffset(dateForDay(today));
  const month = Math.max(first, Math.min(last, selected ?? last));
  const current = monthDate(month);
  const start = dayForDate(current);
  const monthLength = dayForDate(monthDate(month + 1)) - start;
  const played = Object.entries(save.days).filter(([day, round]) => +day <= today && completed(round)).length;
  const years = Array.from({ length: Math.floor(last / 12) - Math.floor(first / 12) + 1 }, (_, index) => Math.floor(last / 12) - index);
  return (
    <main id="content" className="shell standard-page">
      <div className="page-intro"><div className="eyebrow"><span className="signal" /> MISSED A DAY?</div><h1>Archive</h1>
        <p>{played} completed · {today - played} unplayed</p></div>
      <div className="button-row archive-actions">
        <Link href="/game/1" className="button">Earliest</Link><Link href="/game/today" className="button">Latest</Link>
        <button className="button" onClick={() => router.push(`/game/${1 + Math.floor(Math.random() * today)}`)}>Random ↗</button>
      </div>
      <section className="panel calendar">
        <div className="calendar-heading">
          <button className="button square" aria-label="Previous month" disabled={month === first} onClick={() => setSelected(month - 1)}>←</button>
          <h2>{current.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })}</h2>
          <button className="button square" aria-label="Next month" disabled={month === last} onClick={() => setSelected(month + 1)}>→</button>
        </div>
        <div className="calendar-grid">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => <span className="calendar-label" key={day}>{day}</span>)}
          {Array.from({ length: current.getUTCDay() }, (_, i) => <span key={`blank-${i}`} />)}
          {Array.from({ length: monthLength }, (_, i) => {
            const day = start + i;
            const round = save.days[day];
            const played = round && completed(round);
            return day < 1 || day > today ? <span className="calendar-day unavailable" key={day}>{i + 1}</span>
              : <Link className={`calendar-day${played ? " played" : ""}${day === today ? " today" : ""}`} href={`/game/${day}`} key={day}
                aria-label={`Day ${day}, ${displayDate(day)}${played ? `, score ${score(round.attempts)}` : ""}`}>
                <strong>{i + 1}</strong><small>{played ? `${score(round.attempts)}/10` : `#${day}`}</small>
              </Link>;
          })}
        </div>
      </section>
      <section className="months">
        <h2 className="section-label">Jump to a month</h2>
        {years.map((year) => <div className="month-line" key={year}><h3>{year}</h3><div className="button-row">
          {Array.from({ length: 12 }, (_, i) => year * 12 + i).filter((offset) => offset >= first && offset <= last).map((offset) =>
            <button className={`button${offset === month ? " primary" : ""}`} aria-pressed={offset === month}
              key={offset} onClick={() => setSelected(offset)}>{monthDate(offset).toLocaleDateString("en-US", { month: "short", timeZone: "UTC" })}</button>,
          )}
        </div></div>)}
      </section>
    </main>
  );
}
