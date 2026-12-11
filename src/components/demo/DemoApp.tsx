"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { FastForward, Pause, Play } from "@phosphor-icons/react";
import * as D from "@/demo/store";
import { act, setDemo, useDemo } from "@/demo/useDemo";
import { GameProvider } from "@/game/context";
import { demoActions, demoView } from "@/game/demoAdapter";
import { GameShell } from "@/components/game/GameShell";
import { useLang, useT } from "@/i18n";
import { LangToggle } from "@/i18n/ui";


export default function DemoApp() {
  const s = useDemo();
  return s ? <Game s={s} /> : <Setup />;
}

function Setup() {
  const T = useT();
  const S = T.setup;
  const lang = useLang();
  const [name, setName] = useState("");
  const [mode, setMode] = useState<D.Mode>("solo");
  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-[480px] flex-col px-5 pb-10 pt-8">
      <div className="flex items-center justify-between"><Link href="/" className="display text-2xl text-accent">Soaked</Link><LangToggle /></div>
      <h1 className="display mt-10 text-6xl">{S.title}</h1>
      <p className="mt-3 text-muted">{S.sub}</p>
      <form className="mt-8 space-y-6" onSubmit={(e) => { e.preventDefault(); setDemo(D.newDemo({ mode, myName: name, lang })); }}>
        <div>
          <label htmlFor="nm" className="mb-2 block text-sm font-semibold">{S.yourName}</label>
          <input id="nm" className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={30} placeholder={S.namePh} autoComplete="nickname" />
        </div>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">{S.mode}</legend>
          <div className="grid grid-cols-3 gap-2">
            {([["solo", T.modeName.solo], ["duo", T.modeName.duo], ["squad", S.squads3]] as const).map(([v, l]) => (
              <label key={v} className={`flex min-h-[52px] cursor-pointer items-center justify-center rounded-xl border px-2 text-center text-sm font-semibold ${mode === v ? "border-accent bg-accent/10 text-accent" : "border-line text-muted"}`}>
                <input type="radio" name="mode" value={v} className="sr-only" checked={mode === v} onChange={() => setMode(v)} />{l}
              </label>
            ))}
          </div>
        </fieldset>
        <button className="btn btn-primary w-full">{S.start}</button>
      </form>
    </main>
  );
}

function Game({ s }: { s: D.DemoState }) {
  const [paused, setPaused] = useState(false);
  const B = useT().demoBar;
  const v = useMemo(() => demoView(s), [s]);

  // The game clock: every 6 s of real time is 15 min of game time.
  useEffect(() => {
    if (paused || s.status !== "active") return;
    const t = setInterval(() => { if (document.visibilityState === "visible") act((st) => D.tick(st, 15)); }, 6000);
    return () => clearInterval(t);
  }, [paused, s.status]);

  const bar = (
    <div className="flex items-center gap-2 border-t border-line bg-panel/60 px-4 py-2 text-xs text-muted">
      <span className="font-semibold text-text">{B.label}</span>
      <button type="button" className="flex min-h-[36px] items-center gap-1 rounded-full px-2 hover:text-text" onClick={() => setPaused((p) => !p)} aria-pressed={paused}>
        {paused ? <Play size={15} aria-hidden /> : <Pause size={15} aria-hidden />}{paused ? B.resume : B.pause}
      </button>
      <button type="button" className="flex min-h-[36px] items-center gap-1 rounded-full px-2 hover:text-text" onClick={() => act((st) => D.tick(st, 60))} disabled={s.status !== "active"}>
        <FastForward size={15} aria-hidden className="rtl:-scale-x-100" />{B.skip}
      </button>
      <button type="button" className="ms-auto min-h-[36px] rounded-full px-2 hover:text-text" onClick={() => { if (confirm(B.newConfirm)) setDemo(null); }}>
        {B.newDemo}
      </button>
    </div>
  );

  return (
    <GameProvider v={v} a={demoActions}>
      <GameShell bar={bar} />
    </GameProvider>
  );
}
