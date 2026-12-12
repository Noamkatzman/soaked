"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Bell, ChatsCircle, Crosshair, Gavel, ImagesSquare, MapTrifold, Siren, Target, UsersThree } from "@phosphor-icons/react";
import { useGame } from "@/game/context";
import { me, purgeOn } from "@/game/types";
import { Sheet, StatusPill, ago, clock } from "@/components/ui";
import { useT } from "@/i18n";
import { TargetTab } from "./TargetTab";
import { FeedTab } from "./FeedTab";
import { RadarTab } from "./RadarTab";
import { ChatTab } from "./ChatTab";
import { PlayersTab } from "./PlayersTab";
import { ModTab } from "./ModTab";

type Tab = "target" | "feed" | "radar" | "chat" | "players" | "mod";
const ALL_TABS: { id: Tab; Icon: typeof Target }[] = [
  { id: "target", Icon: Target },
  { id: "feed", Icon: ImagesSquare },
  { id: "radar", Icon: MapTrifold },
  { id: "chat", Icon: ChatsCircle },
  { id: "players", Icon: UsersThree },
  { id: "mod", Icon: Gavel },
];

/** The in-game screen, shared by the demo and real games. `bar` is an optional strip above the tabs;
 *  `alertsTop` shows at the top of the alerts sheet (the real game puts the phone-alerts switch there). */
export function GameShell({ bar, alertsTop }: { bar?: ReactNode; alertsTop?: ReactNode }) {
  const { v, a } = useGame();
  const T = useT();
  const S = T.shell;
  const [tab, setTab] = useState<Tab>("target");
  const [notesOpen, setNotesOpen] = useState(false);
  const [seenSplash] = useState(() => v.notes.find((n) => n.kind === "splash")?.id);
  const latestSplash = v.notes.find((n) => n.kind === "splash")?.id;
  const lastNote = useRef(v.notes[0]?.id);
  const tabs = ALL_TABS.filter((x) => x.id !== "mod" || v.isStaff);
  const unread = v.notes.filter((n) => !n.read).length;
  const queue = v.claims.filter((c) => c.status === "disputed").length;
  const mine = me(v);
  const purge = purgeOn(v);
  const myBounty = mine.alive && v.bounties.includes(mine.teamId);

  // Buzz the phone when someone claims me.
  useEffect(() => {
    const n = v.notes[0];
    if (n && n.id !== lastNote.current) {
      lastNote.current = n.id;
      if (n.kind === "claim" && "vibrate" in navigator) navigator.vibrate?.(200);
    }
  }, [v.notes]);

  return (
    <div className="mx-auto flex h-[100dvh] max-w-[480px] flex-col">
      <header className="flex items-center gap-3 px-4 pb-2 pt-[max(.75rem,env(safe-area-inset-top))]">
        <div className="min-w-0">
          <h1 className="display truncate text-2xl">{v.gameName}</h1>
          <p className="font-mono text-xs text-muted">{S.code} <span dir="ltr">{v.code}</span> <span aria-hidden>|</span> <span aria-label={S.gameTime}>{clock(v.now)}</span></p>
        </div>
        <div className="ms-auto flex items-center gap-2">
          <StatusPill status={mine.status} />
          <button type="button" className="relative grid size-11 place-items-center rounded-full bg-panel" onClick={() => { setNotesOpen(true); a.markRead(); }}
            aria-label={S.alerts(unread)}>
            <Bell size={20} aria-hidden />
            {unread > 0 && <span className="absolute end-1.5 top-1.5 grid min-w-[18px] place-items-center rounded-full bg-accent px-1 text-[11px] font-bold text-accent-ink">{unread}</span>}
          </button>
        </div>
      </header>

      {purge && v.purge && (
        <div className="siren mx-4 mb-2 rounded-xl text-[#160604]" role="status">
          <p className="flex items-center gap-2 rounded-xl bg-purge/80 px-4 py-2.5 text-sm font-bold">
            <Siren size={20} weight="fill" aria-hidden /> {S.purge(clock(v.purge.endsAt))}
          </p>
        </div>
      )}
      {myBounty && (
        <p className="mx-4 mb-2 flex items-center gap-2 rounded-xl bg-bounty px-4 py-2.5 text-sm font-bold text-ink" role="status">
          <Crosshair size={20} weight="bold" aria-hidden /> {S.bounty}
        </p>
      )}

      <main id="content" className={`min-h-0 flex-1 px-4 pb-4 pt-2 ${tab === "chat" ? "flex flex-col" : "overflow-y-auto"}`}>
        {tab === "target" && <TargetTab />}
        {tab === "feed" && <FeedTab />}
        {tab === "radar" && <RadarTab />}
        {tab === "chat" && <ChatTab />}
        {tab === "players" && <PlayersTab />}
        {tab === "mod" && v.isStaff && <ModTab />}
      </main>

      {bar}

      <nav aria-label={S.nav} className="grid border-t border-line bg-ink pb-[env(safe-area-inset-bottom)]" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
        {tabs.map(({ id, Icon }) => (
          <button key={id} type="button" onClick={() => setTab(id)} aria-current={tab === id ? "page" : undefined}
            className={`relative flex min-h-[58px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${tab === id ? "text-accent" : "text-muted hover:text-text"}`}>
            <Icon size={22} weight={tab === id ? "fill" : "regular"} aria-hidden />
            {S.tabs[id]}
            {id === "mod" && queue > 0 && <span className="absolute end-[18%] top-2 size-2 rounded-full bg-bounty" aria-label={S.toReview(queue)} />}
          </button>
        ))}
      </nav>

      <Sheet open={notesOpen} onClose={() => setNotesOpen(false)} title={S.alertsTitle}>
        {alertsTop && <div className="mb-4">{alertsTop}</div>}
        {v.notes.length === 0 ? <p className="text-sm text-muted">{S.nothing}</p> : (
          <ul className="divide-y divide-line">
            {v.notes.map((n) => (
              <li key={n.id} className="py-3 text-sm">
                <p>{n.body}</p>
                <p className="mt-0.5 text-xs text-muted">{ago(n.at, v.now)}</p>
              </li>
            ))}
          </ul>
        )}
      </Sheet>

      {latestSplash && latestSplash !== seenSplash && <SplashBurst key={latestSplash} />}
    </div>
  );
}

function SplashBurst() {
  const T = useT();
  const [done, setDone] = useState(false);
  useEffect(() => { const t = setTimeout(() => setDone(true), 1100); return () => clearTimeout(t); }, []);
  if (done) return null;
  const drops: ReactNode[] = Array.from({ length: 12 }, (_, i) => {
    const ang = (i / 12) * Math.PI * 2;
    return (
      <span key={i} className="splash-drop absolute size-3 rounded-full bg-accent"
        style={{ "--dx": `${Math.cos(ang) * 140}px`, "--dy": `${Math.sin(ang) * 140}px` } as React.CSSProperties} />
    );
  });
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-50 grid place-items-center">
      <div className="relative grid place-items-center">
        <span className="splash-ring absolute size-40 rounded-full border-4 border-accent" />
        {drops}
        <p className="display rise text-7xl text-accent">{T.feed.big}</p>
      </div>
    </div>
  );
}
