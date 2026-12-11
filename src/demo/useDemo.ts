"use client";
import { friendlyError } from "@/game/types";
import { useSyncExternalStore } from "react";
import { DemoError, type DemoState } from "./store";

const KEY = "soaked-demo-v1";
let state: DemoState | null = null;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded) return;
  loaded = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as DemoState;
      // blob: URLs die with the tab; drop them so the UI shows the placeholder instead
      s.claims.forEach((c) => { if (c.mediaUrl?.startsWith("blob:")) c.mediaUrl = undefined; });
      if (s.version === 1) state = s;
    }
  } catch { /* corrupt save: start fresh */ }
}

function save() {
  try { if (state) localStorage.setItem(KEY, JSON.stringify(state)); else localStorage.removeItem(KEY); }
  catch { /* storage full (big photos): keep playing in memory */ }
}

export function setDemo(next: DemoState | null) {
  state = next;
  save();
  listeners.forEach((l) => l());
}

/** Run a store action. Returns an error message for the UI, or null. */
export function act(fn: (s: DemoState) => DemoState): string | null {
  if (!state) return friendlyError("no_demo");
  try {
    setDemo(fn(state));
    return null;
  } catch (e) {
    if (e instanceof DemoError) return friendlyError(e.message);
    throw e;
  }
}

export function useDemo(): DemoState | null {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => listeners.delete(cb); },
    () => { load(); return state; },
    () => null,
  );
}
