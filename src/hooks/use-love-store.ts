import { useCallback, useEffect, useState } from "react";

import { dateKey, defaultState, emptyDay, rollover, type LoveState } from "@/lib/schedule";

const STORAGE_KEY = "kegiatan-kekasihku:v1";

function loadState(today: string): LoveState {
  const base = defaultState(today);
  if (typeof window === "undefined") return base;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const saved = JSON.parse(raw) as Partial<LoveState> | null;
    if (!saved || typeof saved !== "object") return base;
    const merged: LoveState = {
      ...base,
      ...saved,
      day: { ...emptyDay(saved.day?.date ?? today), ...saved.day },
      kuliah: { ...base.kuliah, ...saved.kuliah },
      coupons: Array.isArray(saved.coupons) ? saved.coupons : [],
    };
    return rollover(merged, today);
  } catch {
    return base;
  }
}

function saveState(state: LoveState): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

/** Everything the app remembers lives in this one localStorage entry. */
export function useLoveStore() {
  const [state, setState] = useState<LoveState | null>(null);

  useEffect(() => {
    setState(loadState(dateKey(new Date())));
  }, []);

  useEffect(() => {
    if (state) saveState(state);
  }, [state]);

  const update = useCallback((fn: (s: LoveState) => LoveState) => {
    setState((s) => (s ? fn(s) : s));
  }, []);

  return { state, update };
}

/** Ticks once a second; null until the browser has mounted the page. */
export function useNow(): Date | null {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}
