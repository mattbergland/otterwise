import Link from "next/link";
import { summarize } from "../../lib/game";

export default function StatBlock({ stats }: { stats: ReturnType<typeof summarize> }) {
  return (
    <dl className="stat-grid">
      <div><dt>Played</dt><dd>{stats.played}</dd></div>
      <div><dt>Current streak</dt><dd>{stats.streak}</dd></div>
      <div><dt>Best streak</dt><dd>{stats.bestStreak}</dd></div>
      <div><dt>Average score</dt><dd>{stats.average.toFixed(1)}</dd></div>
      <div><dt>Best score</dt><dd>{stats.played ? stats.best : "—"}</dd></div>
      <div><dt>Best day</dt><dd>{stats.bestDay ? <Link href={`/game/${stats.bestDay}`}>#{stats.bestDay}</Link> : "—"}</dd></div>
    </dl>
  );
}
