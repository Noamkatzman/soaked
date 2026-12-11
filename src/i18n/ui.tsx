"use client";
import { useEffect } from "react";
import { applyDir, setLang, useLang, useT } from "./index";

/** Keeps <html lang/dir> in step with the chosen language. */
export function LangSync() {
  const lang = useLang();
  useEffect(() => { applyDir(lang); }, [lang]);
  return null;
}

export function LangToggle({ className = "" }: { className?: string }) {
  const lang = useLang();
  const t = useT();
  return (
    <button type="button" lang={lang === "he" ? "en" : "he"} aria-label={t.langSwitchAria}
      onClick={() => setLang(lang === "he" ? "en" : "he")}
      className={`min-h-[40px] rounded-full px-3 text-sm font-semibold text-muted hover:text-text ${className}`}>
      {t.langSwitch}
    </button>
  );
}
