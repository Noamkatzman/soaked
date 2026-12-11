"use client";
import { targetOf } from "@/engine/ring";
import * as D from "@/demo/store";
import { act } from "@/demo/useDemo";
import type { GameActions, GameView, PlayerV } from "./types";

export function demoView(s: D.DemoState): GameView {
  const players: PlayerV[] = s.players.map((p) => ({
    id: p.id, name: p.name, hue: p.hue, teamId: p.teamId, alive: D.isAlive(s, p.id), status: D.status(s, p.id),
  }));
  const pv = (id: string) => players.find((p) => p.id === id)!;
  const t = D.myTarget(s);
  const me = D.me(s);
  return {
    kind: "demo",
    meId: D.ME,
    isStaff: me.role === "admin",
    gameName: s.gameName,
    code: s.code,
    status: s.status,
    teamSize: s.teamSize,
    now: s.now,
    players,
    teams: s.teams,
    winnerTeamId: s.status === "ended" ? s.engine.ring[0] ?? null : null,
    myTarget: t ? { team: t.team, players: t.players.map((p) => pv(p.id)) } : null,
    revealed: !!t && s.revealedTarget === t.team.id,
    legalVictims: D.legalVictims(s).map(({ p, why }) => ({ p: pv(p.id), why })),
    claims: s.claims,
    posts: s.posts,
    chat: s.chat,
    notes: s.notes,
    purge: D.purgeOn(s) ? s.purge : null,
    safeNow: D.safeNow(s),
    safeHours: s.safeHours,
    safeItems: s.safeItems,
    bountyHours: s.bountyHours,
    bounties: s.engine.bounties,
    radar: D.radar(s),
    center: s.center,
    myLocation: { mode: me.locationMode, lat: me.lat, lng: me.lng },
    ring: s.engine.ring.map((u) => ({ hunter: u, target: targetOf(s.engine, u) ?? u })),
  };
}

const run = (fn: (s: D.DemoState) => D.DemoState) => Promise.resolve(act(fn));

export const demoActions: GameActions = {
  reveal: () => run(D.reveal),
  submitClaim: (victimId, media, caption) => run((s) => D.submitClaim(s, victimId, { url: media.url, type: media.type }, caption)),
  respond: (id, accept, reason) => run((s) => D.respond(s, id, accept, reason)),
  resolve: (id, ok) => run((s) => D.resolve(s, id, ok)),
  startPurge: (m) => run((s) => D.startPurge(s, m)),
  endPurge: () => run(D.endPurge),
  placeBounty: (t) => run((s) => D.placeBounty(s, t)),
  sendChat: (b, teamOnly, broadcast) => run((s) => {
    const n = D.sendChat(s, b, teamOnly);
    if (broadcast && !teamOnly && n !== s) n.chat[n.chat.length - 1].kind = "broadcast";
    return n;
  }),
  togglePin: (id) => run((s) => D.togglePin(s, id)),
  react: (id, e) => run((s) => D.react(s, id, e)),
  comment: (id, b) => run((s) => D.comment(s, id, b)),
  hidePost: (id) => run((s) => D.hidePost(s, id)),
  report: () => Promise.resolve(null),
  setLocation: (mode, pos) => run((s) => D.setLocation(s, mode, pos)),
  markRead: () => run(D.markRead),
};
