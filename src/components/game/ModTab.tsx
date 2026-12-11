"use client";
import { useState } from "react";
import { Check, Crosshair, Siren, X } from "@phosphor-icons/react";
import { useGame } from "@/game/context";
import { player, purgeOn, team } from "@/game/types";
import { Avatar, Empty, ago } from "@/components/ui";

export function ModTab() {
  const { v, a } = useGame();
  const queue = v.claims.filter((c) => c.status === "disputed" || (c.status === "pending" && v.now - c.createdAt > 3 * 3_600_000));
  const [mins, setMins] = useState(60);
  const [showRing, setShowRing] = useState(false);
  const [bountyTeam, setBountyTeam] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const aliveTeam = (id: string) => v.players.some((p) => p.teamId === id && p.alive);
  const openTeams = v.teams.filter((t) => aliveTeam(t.id) && !v.bounties.includes(t.id));
  const go = async (p: Promise<string | null>) => setErr(await p);

  return (
    <div className="space-y-6">
      {err && <p className="rounded-xl bg-purge/15 p-3 text-sm text-purge" role="alert">{err}</p>}
      <section aria-labelledby="q-h">
        <h2 id="q-h" className="mb-3 font-semibold">Review queue <span className="text-muted">({queue.length})</span></h2>
        {queue.length === 0 ? (
          <Empty title="All clear" body="Disputed splashes, and claims nobody answered for 3 hours, show up here." />
        ) : (
          <ul className="space-y-3">
            {queue.map((c) => {
              const att = player(v, c.attackerId);
              const vic = player(v, c.victimId);
              return (
                <li key={c.id} className="rise card p-4">
                  <div className="flex items-center gap-2 text-sm">
                    <Avatar name={att?.name ?? "?"} hue={att?.hue ?? 0} size={30} />
                    <span><b>{att?.name}</b> claims <b>{vic?.name}</b></span>
                  </div>
                  <p className="mt-2 text-xs text-muted">{ago(c.occurredAt, v.now)}, {c.reason} splash{c.caption && `, "${c.caption}"`}</p>
                  {c.mediaUrl ? (
                    c.mediaType === "video"
                      ? <video src={c.mediaUrl} controls playsInline className="mt-3 aspect-video w-full rounded-xl bg-panel-2 object-cover" aria-label="Proof clip" />
                      // eslint-disable-next-line @next/next/no-img-element
                      : <img src={c.mediaUrl} alt="Proof photo" className="mt-3 aspect-video w-full rounded-xl object-cover" />
                  ) : <p className="mt-3 rounded-xl bg-panel-2 p-3 text-xs text-muted">{v.kind === "demo" ? "Demo bot claim, no footage. In a real game the clip plays here." : "No footage attached."}</p>}
                  {c.dispute && <p className="mt-3 rounded-xl border border-bounty/40 bg-bounty/10 p-3 text-sm"><b>{vic?.name}:</b> {c.dispute}</p>}
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <button type="button" className="btn btn-ghost" onClick={() => go(a.resolve(c.id, false))}><X size={18} aria-hidden />Reject</button>
                    <button type="button" className="btn btn-primary" onClick={() => go(a.resolve(c.id, true))}><Check size={18} aria-hidden />Approve</button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="purge-h" className="card p-5">
        <h2 id="purge-h" className="flex items-center gap-2 font-semibold"><Siren size={18} className="text-purge" aria-hidden />Purge</h2>
        <p className="mt-1 text-sm text-muted">Turns off every safe rule. Anyone can splash anyone except teammates.</p>
        {purgeOn(v) ? (
          <button type="button" className="btn btn-ghost mt-4 w-full" onClick={() => go(a.endPurge())}>End purge now</button>
        ) : (
          <div className="mt-4 flex gap-3">
            <label htmlFor="pm" className="sr-only">Purge length</label>
            <select id="pm" className="field" value={mins} onChange={(e) => setMins(+e.target.value)}>
              {[30, 60, 120, 240].map((m) => <option key={m} value={m}>{m < 60 ? `${m} min` : `${m / 60} h`}</option>)}
            </select>
            <button type="button" className="btn btn-danger" onClick={() => go(a.startPurge(mins))}>Start purge</button>
          </div>
        )}
      </section>

      <section aria-labelledby="b-h" className="card p-5">
        <h2 id="b-h" className="flex items-center gap-2 font-semibold"><Crosshair size={18} className="text-bounty" aria-hidden />Bounty</h2>
        <p className="mt-1 text-sm text-muted">Auto after {v.bountyHours}h without a splash. Or place one by hand.</p>
        <div className="mt-4 flex gap-3">
          <label htmlFor="bt" className="sr-only">{v.teamSize > 1 ? "Team" : "Player"}</label>
          <select id="bt" className="field" value={bountyTeam} onChange={(e) => setBountyTeam(e.target.value)}>
            <option value="">Pick {v.teamSize > 1 ? "a team" : "a player"}</option>
            {openTeams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          <button type="button" className="btn btn-ghost" disabled={!bountyTeam} onClick={() => { go(a.placeBounty(bountyTeam)); setBountyTeam(""); }}>Place</button>
        </div>
      </section>

      {v.ring && (
        <section aria-labelledby="ring-h" className="card p-5">
          <h2 id="ring-h" className="font-semibold">Target ring</h2>
          <p className="mt-1 text-sm text-muted">Mods only. Players can never load this, not even through the network.</p>
          <button type="button" className="btn btn-ghost mt-4 w-full" aria-expanded={showRing} onClick={() => setShowRing((s) => !s)}>
            {showRing ? "Hide ring" : "Show ring"}
          </button>
          {showRing && (
            <ol className="mt-4 space-y-1.5 text-sm">
              {v.ring.map((r) => (
                <li key={r.hunter} className="flex items-center gap-2">
                  <span className="font-medium">{team(v, r.hunter)?.name}</span>
                  <span className="text-muted">hunts</span>
                  <span className="font-medium">{team(v, r.target)?.name}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}
    </div>
  );
}
