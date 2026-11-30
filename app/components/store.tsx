"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { daily } from "../../lib/catalog";
import { EMPTY_SAVE, localDay, parseSave, type Save } from "../../lib/game";

const KEY = "otterwise-v1";
const Store = createContext<{
  save: Save; today: number | null; update: (change: (before: Save) => Save) => void;
} | null>(null);

export function GameStore({ children }: { children: ReactNode }) {
  const [save, setSave] = useState(EMPTY_SAVE);
  const [today, setToday] = useState<number | null>(null);
  const saved = useRef(EMPTY_SAVE);

  useEffect(() => {
    const refresh = () => setToday(localDay());
    const read = () => {
      try {
        const value = localStorage.getItem(KEY);
        saved.current = value ? parseSave(value, daily) : EMPTY_SAVE;
        setSave(saved.current);
      } catch {}
    };
    const storage = (event: StorageEvent) => {
      if (event.key === KEY || event.key === null) read();
    };
    read();
    refresh();
    const timer = window.setInterval(refresh, 5_000);
    window.addEventListener("storage", storage);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("storage", storage);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  function update(change: (before: Save) => Save) {
    const value = change(saved.current);
    saved.current = value;
    try { localStorage.setItem(KEY, JSON.stringify(value)); } catch {}
    setSave(value);
  }

  return <Store.Provider value={{ save, today, update }}>{children}</Store.Provider>;
}

export function useGameStore() {
  const store = useContext(Store);
  if (!store) throw new Error("Missing Otterwise store");
  return store;
}
