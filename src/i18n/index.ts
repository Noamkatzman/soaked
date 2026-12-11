"use client";
/**
 * Language: Hebrew by default, English on request. Saved in localStorage.
 * Server render is always Hebrew (the default), so there is no hydration mismatch;
 * an English choice swaps in right after load.
 */
import { useSyncExternalStore } from "react";
import { en, he, type Dict } from "./dict";

export type Lang = "he" | "en";
const KEY = "soaked-lang";
const DICTS: Record<Lang, Dict> = { he, en };
const listeners = new Set<() => void>();
let current: Lang | null = null;

export function getLang(): Lang {
  if (current) return current;
  if (typeof window === "undefined") return "he";
  current = localStorage.getItem(KEY) === "en" ? "en" : "he";
  return current;
}

export function setLang(l: Lang) {
  current = l;
  try { localStorage.setItem(KEY, l); } catch { /* private mode */ }
  applyDir(l);
  listeners.forEach((f) => f());
}

export function applyDir(l: Lang) {
  document.documentElement.lang = l;
  document.documentElement.dir = l === "he" ? "rtl" : "ltr";
}

export function useLang(): Lang {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => listeners.delete(cb); },
    getLang,
    () => "he",
  );
}

export const useT = (): Dict => DICTS[useLang()];
/** For code outside React (error mapping, adapters). */
export const t = (): Dict => DICTS[getLang()];
