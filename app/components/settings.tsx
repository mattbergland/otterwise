"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { daily } from "../../lib/catalog";
import { parseSave, type Settings as Preferences } from "../../lib/game";
import { useGameStore } from "./store";

const OPTIONS: { key: keyof Preferences; title: string; detail: string }[] = [
  { key: "animation", title: "High-score animation", detail: "Celebrate scores of 8 or more with confetti." },
  { key: "group", title: "Group similar categories", detail: "Collapse repetitive categories into expandable groups." },
  { key: "focus", title: "Focus the guess field", detail: "Automatically focus the input on desktop when a new question appears." },
];

export default function Settings() {
  const { save, update } = useGameStore();
  const [message, setMessage] = useState("");
  const file = useRef<HTMLInputElement>(null);

  function download() {
    const href = URL.createObjectURL(new Blob([JSON.stringify(save, null, 2) + "\n"], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = href;
    link.download = "otterwise-stats.json";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(href), 1_000);
  }

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];
    event.target.value = "";
    if (!selected) return;
    try {
      const contents = await selected.text();
      const imported = parseSave(contents, daily);
      const dropped = Object.keys(parseSave(contents).days).length - Object.keys(imported.days).length;
      if (!window.confirm("Replace the stats and settings stored in this browser?")) return;
      update(() => imported);
      setMessage(dropped ? "Stats and settings imported. Rounds that don’t match the current puzzles were skipped."
        : "Stats and settings imported.");
    } catch { setMessage("That file isn’t a valid Otterwise export."); }
  }

  return (
    <main id="content" className="shell standard-page">
      <div className="page-intro"><div className="eyebrow"><span className="signal" /> YOUR PREFERENCES</div><h1>Settings</h1>
        <p>Make the game work the way you like.</p></div>
      <section className="panel padded">
        <h2 className="section-label">Gameplay</h2>
        {OPTIONS.map(({ key, title, detail }) => <label className="setting-row" key={key}>
          <span><strong>{title}</strong><small>{detail}</small></span>
          <input type="checkbox" checked={save.settings[key]} onChange={(event) => {
            const checked = event.target.checked;
            update((previous) => ({ ...previous, settings: { ...previous.settings, [key]: checked } }));
          }} />
        </label>)}
      </section>
      <section className="panel padded backup">
        <h2 className="section-label">Back up your stats</h2>
        <p className="muted">Export a JSON backup to move your scores and settings to another browser. Importing replaces your current save.</p>
        <div className="button-row">
          <button className="button primary" onClick={download}>Export JSON ↓</button>
          <button className="button" onClick={() => file.current?.click()}>Import JSON ↑</button>
          <input ref={file} type="file" accept="application/json,.json" hidden onChange={upload} />
        </div>
        {message && <p role="status">{message}</p>}
      </section>
    </main>
  );
}
