"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Copy, Trash, UserMinus } from "@phosphor-icons/react";
import { sb } from "@/lib/supabase";
import { friendlyError } from "@/game/types";
import type { LiveRaw } from "@/game/useLiveGame";
import { Avatar } from "@/components/ui";
import { useT } from "@/i18n";
import { PushCard } from "./PushCard";

const hue = (seed: string) => parseInt((seed || "0").slice(0, 6), 16) % 360;

export function Lobby({ raw, reload }: { raw: LiveRaw; reload: () => void }) {
  const g = raw.game;
  const me = raw.players.find((p) => p.user_id === raw.uid)!;
  const host = g.host_id === raw.uid;
  const staff = me.role !== "player";
  const router = useRouter();
  const T = useT();
  const t = T.lobby;
  const DAYS = T.days;
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [rule, setRule] = useState({ label: T.lobby.ruleDefault, start: "08:00", end: "15:00", days: [1, 2, 3, 4, 5] });
  const s = sb();
  const run = async (p: PromiseLike<{ error: { message: string } | null }>) => {
    const r = await p; setErr(r.error ? friendlyError(r.error.message) : null); reload();
  };

  const base = `${location.origin}/join/${g.code}`;
  async function copy(text: string, key: string) {
    try {
      if (navigator.share && /Mobi/.test(navigator.userAgent)) await navigator.share({ title: t.shareTitle, url: text });
      else { await navigator.clipboard.writeText(text); setCopied(key); setTimeout(() => setCopied(null), 1500); }
    } catch { /* share sheet closed */ }
  }

  const hours = raw.safeRules.filter((r) => r.kind === "hours");
  const teamsWithPlayers = raw.teams.map((tm) => ({ id: tm.id as string, name: tm.name as string, players: raw.players.filter((p) => p.team_id === tm.id) })).filter((tm) => tm.players.length);

  return (
    <main className="mx-auto min-h-[100dvh] max-w-[480px] px-5 pb-12 pt-8">
      <Link href="/games" className="display text-2xl text-accent">Soaked</Link>
      <h1 className="display mt-8 text-5xl">{g.name}</h1>
      <p className="mt-2 text-muted">{host ? t.hostSub : t.waitSub}</p>
      {err && <p className="mt-4 rounded-xl bg-purge/15 p-3 text-sm text-purge" role="alert">{err}</p>}

      <section aria-labelledby="inv-h" className="card mt-6 p-5">
        <h2 id="inv-h" className="font-semibold">{t.invite}</h2>
        <p className="mt-3 font-mono text-4xl tracking-[.2em]" dir="ltr">{g.code}</p>
        <div className="mt-4 grid gap-2">
          <button type="button" className="btn btn-ghost w-full" onClick={() => copy(base, "game")}>
            <Copy size={18} aria-hidden />{copied === "game" ? t.copied : g.mode === "solo" ? t.copyInvite : t.inviteNewTeam}
          </button>
          {g.mode !== "solo" && (
            <button type="button" className="btn btn-ghost w-full" onClick={() => copy(`${base}?team=${me.team_id}`, "team")}>
              <Copy size={18} aria-hidden />{copied === "team" ? t.copied : t.inviteMyTeam(g.team_size)}
            </button>
          )}
        </div>
      </section>

      <section aria-labelledby="ros-h" className="mt-8">
        <h2 id="ros-h" className="mb-3 font-semibold">{t.joined(raw.players.length, teamsWithPlayers.length, g.mode === "solo")}</h2>
        <div className="space-y-4">
          {teamsWithPlayers.map((tm) => (
            <div key={tm.id}>
              {g.mode !== "solo" && <p className="mb-2 text-sm font-semibold text-muted">{tm.name} <span className="font-normal">({tm.players.length}/{g.team_size})</span></p>}
              <ul className="card divide-y divide-line">
                {tm.players.map((p) => {
                  const prof = Array.isArray(p.profiles) ? p.profiles[0] : p.profiles;
                  return (
                    <li key={p.id} className="flex items-center gap-3 px-4 py-3">
                      <Avatar name={prof?.display_name ?? "?"} hue={hue(prof?.avatar_seed)} size={34} />
                      <span className="font-medium">{prof?.display_name}{p.user_id === raw.uid && <span className="text-muted"> {T.players.you}</span>}</span>
                      {p.role !== "player" && <span className="rounded-full bg-panel-2 px-2 py-0.5 text-xs text-muted">{p.role === "admin" ? t.host : t.mod}</span>}
                      {staff && p.user_id !== raw.uid && (
                        <button type="button" className="ms-auto grid size-10 place-items-center rounded-full text-muted hover:text-purge" aria-label={t.remove(prof?.display_name ?? "")}
                          onClick={() => { if (confirm(t.removeConfirm(prof?.display_name ?? ""))) run(s.rpc("leave_game", { p_game: g.id, p_player: p.id })); }}>
                          <UserMinus size={18} aria-hidden />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <div className="mt-8"><PushCard /></div>

      <section aria-labelledby="safe-h" className="card mt-8 p-5">
        <h2 id="safe-h" className="font-semibold">{t.safeTitle}</h2>
        <p className="mt-1 text-sm text-muted">{t.safeBody}</p>
        {hours.length === 0 ? <p className="mt-3 text-sm text-muted">{t.none}</p> : (
          <ul className="mt-3 space-y-2 text-sm">
            {hours.map((r) => (
              <li key={r.id} className="flex items-center gap-2">
                <span className="font-medium">{r.label}</span>
                <span className="text-muted">{(r.days as number[]).map((d) => DAYS[d]).join(" ")} · <span dir="ltr">{r.start_time.slice(0, 5)}–{r.end_time.slice(0, 5)}</span></span>
                {staff && (
                  <button type="button" className="ms-auto grid size-10 place-items-center rounded-full text-muted hover:text-purge" aria-label={t.deleteRule(r.label)}
                    onClick={() => run(s.from("safe_rules").delete().eq("id", r.id))}><Trash size={16} aria-hidden /></button>
                )}
              </li>
            ))}
          </ul>
        )}
        {staff && (
          <form className="mt-5 space-y-3 border-t border-line pt-5" onSubmit={(e) => {
            e.preventDefault();
            run(s.from("safe_rules").insert({ game_id: g.id, kind: "hours", label: rule.label.trim() || t.ruleFallback, days: rule.days, start_time: rule.start, end_time: rule.end }));
          }}>
            <label htmlFor="rl" className="sr-only">{t.ruleLabel}</label>
            <input id="rl" className="field" value={rule.label} maxLength={40} onChange={(e) => setRule({ ...rule, label: e.target.value })} />
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs text-muted">{t.from}<input type="time" className="field mt-1" value={rule.start} onChange={(e) => setRule({ ...rule, start: e.target.value })} /></label>
              <label className="text-xs text-muted">{t.to}<input type="time" className="field mt-1" value={rule.end} onChange={(e) => setRule({ ...rule, end: e.target.value })} /></label>
            </div>
            <fieldset className="flex flex-wrap gap-1.5">
              <legend className="sr-only">{t.daysLegend}</legend>
              {DAYS.map((d, i) => (
                <label key={d} className={`grid min-h-[40px] min-w-[44px] cursor-pointer place-items-center rounded-full border px-2 text-xs font-semibold ${rule.days.includes(i) ? "border-accent bg-accent/10 text-accent" : "border-line text-muted"}`}>
                  <input type="checkbox" className="sr-only" checked={rule.days.includes(i)}
                    onChange={() => setRule({ ...rule, days: rule.days.includes(i) ? rule.days.filter((x) => x !== i) : [...rule.days, i].sort() })} />{d}
                </label>
              ))}
            </fieldset>
            <button className="btn btn-ghost w-full" disabled={!rule.days.length || rule.start >= rule.end}>{t.addRule}</button>
          </form>
        )}
      </section>

      <div className="mt-8 space-y-3">
        {host && (
          <button type="button" className="btn btn-primary w-full" disabled={busy || teamsWithPlayers.length < 2}
            onClick={async () => { setBusy(true); await run(s.rpc("start_game", { p_game: g.id })); setBusy(false); }}>
            {teamsWithPlayers.length < 2 ? t.need2 : busy ? t.starting : t.start}
          </button>
        )}
        {!host && (
          <button type="button" className="btn btn-ghost w-full"
            onClick={async () => { if (confirm(t.leaveConfirm)) { await run(s.rpc("leave_game", { p_game: g.id })); router.push("/games"); } }}>
            {t.leave}
          </button>
        )}
      </div>
    </main>
  );
}
