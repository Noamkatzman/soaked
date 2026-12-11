/**
 * Demo Mode: a full 12-player game that runs in the browser with bots.
 * Uses the same target engine as the server (src/engine/ring.ts) so the
 * rules you see here are the rules the real game enforces.
 */
import {
  assertRingIntegrity, eliminate, splashReason, startGame, targetOf, winner,
  type GameState,
} from "@/engine/ring";

export const ME = "you";
export type Mode = "solo" | "duo" | "squad";
export type LocationMode = "off" | "fuzzy" | "exact_on_bounty";
export type Emoji = "splash" | "fire" | "skull" | "laugh" | "cap";
export const EMOJIS: Emoji[] = ["splash", "fire", "skull", "laugh", "cap"];

export type Player = {
  id: string; name: string; hue: number; teamId: string; isBot: boolean;
  role: "player" | "admin"; lat: number; lng: number; locationMode: LocationMode;
  lastSplashAt: number | null;
};
export type Team = { id: string; name: string };
export type Claim = {
  id: string; attackerId: string; victimId: string; reason: "target" | "bounty" | "purge";
  status: "pending" | "disputed" | "approved" | "rejected";
  mediaUrl?: string; mediaType?: "photo" | "video"; caption?: string;
  occurredAt: number; createdAt: number; dispute?: string; resolvedAt?: number;
};
export type Post = {
  claimId: string; hidden: boolean;
  reactions: Record<Emoji, string[]>;
  comments: { id: string; playerId: string; body: string; at: number }[];
};
export type Msg = { id: string; teamId: string | null; playerId: string; body: string; at: number; kind: "chat" | "broadcast"; pinned?: boolean };
export type Note = { id: string; kind: string; body: string; at: number; read: boolean };
export type SafeHours = { label: string; days: number[]; start: number; end: number };

export type DemoState = {
  version: 1;
  gameName: string; code: string; mode: Mode; teamSize: number;
  status: "active" | "ended";
  startedAt: number; now: number;
  engine: GameState;
  players: Player[]; teams: Team[];
  claims: Claim[]; posts: Post[]; chat: Msg[]; notes: Note[];
  purge: { startsAt: number; endsAt: number } | null;
  safeHours: SafeHours[]; safeItems: string[]; bountyHours: number;
  revealedTarget: string | null;
  center: { lat: number; lng: number };
};

// ───────────────────────── setup ─────────────────────────

const BOT_NAMES = [
  "Noa Katz", "Eli Rosen", "Tamar Saad", "Diego Marín", "Priya Nair", "Owen Tate",
  "Lior Ben-Ami", "Amara Osei", "Kai Watanabe", "Sofia Greco", "Theo Laurent", "Zara Haddad",
  "Yoni Dahan", "Mila Petrova", "Ravi Kapoor",
];
const TEAM_NAMES = ["Pool Sharks", "Wet Paint", "Drip Squad", "Low Tide", "Hose Bros", "Rip Current", "Puddle Gang", "Squall"];
const BOT_CHAT = [
  "who has the purge schedule", "my target is never home bro", "the floaties rule is a crime",
  "someone was in a bush outside my house", "practice ends at 7, im safe till then", "who soaked Eli lmao",
  "bounty kids better hide", "i fear no one except whoever has me", "bringing a bucket tomorrow",
];
const DISPUTES = [
  "I was holding my duck, check the clip", "That was during practice, safe hours",
  "Barely touched my shoe", "I had goggles on",
];
const CAPTIONS = ["got em at the bus stop", "behind the car, never saw it", "drive-by", "mailbox ambush", "porch light betrayal"];

let idn = 0;
const uid = (p: string) => `${p}_${Date.now().toString(36)}${(idn++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const pick = <T,>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)];
const jitter = (n: number, spread: number) => n + (Math.random() - 0.5) * spread;

export function newDemo(opts: { mode: Mode; myName: string }): DemoState {
  const teamSize = opts.mode === "solo" ? 1 : opts.mode === "duo" ? 2 : 3;
  const total = 12;
  const names = [...BOT_NAMES].sort(() => Math.random() - 0.5).slice(0, total - 1);
  const center = { lat: 32.0853, lng: 34.7818 };

  const teams: Team[] = [];
  const players: Player[] = [];
  const all = [opts.myName.trim() || "You", ...names];
  all.forEach((name, i) => {
    const t = Math.floor(i / teamSize);
    if (!teams[t]) teams[t] = { id: `team_${t}`, name: teamSize === 1 ? name : TEAM_NAMES[t % TEAM_NAMES.length] };
    players.push({
      id: i === 0 ? ME : `bot_${i}`, name, hue: Math.floor((i * 137) % 360), teamId: teams[t].id,
      isBot: i !== 0, role: i === 0 ? "admin" : "player",
      lat: jitter(center.lat, 0.05), lng: jitter(center.lng, 0.06),
      locationMode: i === 0 ? "off" : pick<LocationMode>(["fuzzy", "fuzzy", "exact_on_bounty", "off"]),
      lastSplashAt: null,
    });
  });

  // Start Friday 4pm local so school safe hours are just over.
  const d = new Date();
  d.setDate(d.getDate() + ((5 - d.getDay() + 7) % 7));
  d.setHours(16, 0, 0, 0);
  const start = d.getTime();

  const engine = startGame(players.map((p) => ({ id: p.id, unitId: p.teamId, alive: true })));
  const s: DemoState = {
    version: 1,
    gameName: "Class of '27 Splash-Off", code: "WET4ME", mode: opts.mode, teamSize,
    status: "active", startedAt: start, now: start, engine, players, teams,
    claims: [], posts: [], chat: [], notes: [], purge: null,
    safeHours: [
      { label: "School hours", days: [1, 2, 3, 4, 5], start: 8, end: 15 },
      { label: "Sports practice", days: [2, 4], start: 17, end: 19 },
    ],
    safeItems: ["Floaties on both arms", "Swim goggles on your face", "Holding a rubber duck"],
    bountyHours: 24, revealedTarget: null, center,
  };
  s.chat.push({
    id: uid("m"), teamId: null, playerId: ME, kind: "broadcast", pinned: true, at: start,
    body: "Game on. Safe: school hours, practice, floaties, goggles, rubber duck. 24h without a splash = bounty.",
  });
  note(s, "game_started", "The game is on. Tap your card to reveal your target.");
  return s;
}

// ───────────────────────── queries ─────────────────────────

export const player = (s: DemoState, id: string) => s.players.find((p) => p.id === id)!;
export const team = (s: DemoState, id: string) => s.teams.find((t) => t.id === id)!;
export const isAlive = (s: DemoState, id: string) => !!s.engine.players.find((p) => p.id === id)?.alive;
export const me = (s: DemoState) => player(s, ME);
export const purgeOn = (s: DemoState, at = s.now) => !!s.purge && at >= s.purge.startsAt && at < s.purge.endsAt;
export const hasBounty = (s: DemoState, teamId: string) => s.engine.bounties.includes(teamId);

export function safeNow(s: DemoState, at = s.now): SafeHours | null {
  if (purgeOn(s, at)) return null;
  const d = new Date(at);
  const h = d.getHours() + d.getMinutes() / 60;
  return s.safeHours.find((r) => r.days.includes(d.getDay()) && h >= r.start && h < r.end) ?? null;
}

/** My current target team, or null. The only ring fact a player ever gets. */
export function myTarget(s: DemoState) {
  if (!isAlive(s, ME) || s.status !== "active") return null;
  const t = targetOf(withPurge(s), me(s).teamId);
  if (!t) return null;
  return { team: team(s, t), players: s.players.filter((p) => p.teamId === t && isAlive(s, p.id)) };
}

/** Players I may splash right now (target, bounty, purge), with the reason. */
export function legalVictims(s: DemoState) {
  const st = withPurge(s);
  return s.players
    .map((p) => ({ p, why: splashReason(st, ME, p.id) }))
    .filter((x) => x.why && !openClaimOn(s, x.p.id)) as { p: Player; why: Claim["reason"] }[];
}

export const openClaimOn = (s: DemoState, victimId: string) =>
  s.claims.find((c) => c.victimId === victimId && (c.status === "pending" || c.status === "disputed"));

export function status(s: DemoState, id: string): "alive" | "out" | "bounty" | "safe" | "winner" {
  const p = player(s, id);
  if (s.status === "ended" && winner(s.engine) === p.teamId) return "winner";
  if (!isAlive(s, id)) return "out";
  if (hasBounty(s, p.teamId)) return "bounty";
  if (safeNow(s)) return "safe";
  return "alive";
}

/** Radar points, same rules as get_radar(): teammates, bounty teams, everyone in a purge; ~450 m grid. */
export function radar(s: DemoState) {
  const mine = me(s);
  const grid = 0.004;
  const blur = (n: number) => Math.round(n / grid) * grid + grid / 2;
  return s.players
    .filter((p) => p.id !== ME && isAlive(s, p.id) && p.locationMode !== "off")
    .filter((p) => p.teamId === mine.teamId || hasBounty(s, p.teamId) || purgeOn(s))
    .map((p) => {
      const exact = hasBounty(s, p.teamId) && p.locationMode === "exact_on_bounty";
      return {
        id: p.id, name: p.name,
        kind: (p.teamId === mine.teamId ? "team" : hasBounty(s, p.teamId) ? "bounty" : "purge") as "team" | "bounty" | "purge",
        lat: exact ? p.lat : blur(p.lat), lng: exact ? p.lng : blur(p.lng), exact,
      };
    });
}

// ───────────────────────── actions ─────────────────────────

function withPurge(s: DemoState): GameState {
  return { ...s.engine, purge: purgeOn(s) };
}
function note(s: DemoState, kind: string, body: string) {
  s.notes.unshift({ id: uid("n"), kind, body, at: s.now, read: false });
  s.notes = s.notes.slice(0, 60);
}
function clone(s: DemoState): DemoState {
  return structuredClone(s);
}

export class DemoError extends Error {}

export function reveal(s0: DemoState): DemoState {
  const s = clone(s0);
  s.revealedTarget = myTarget(s)?.team.id ?? null;
  return s;
}

export function submitClaim(
  s0: DemoState, victimId: string, media?: { url: string; type: "photo" | "video" }, caption?: string,
): DemoState {
  const s = clone(s0);
  if (!isAlive(s, ME)) throw new DemoError("You're out. Spectators can't splash.");
  const why = splashReason(withPurge(s), ME, victimId);
  if (!why) throw new DemoError("That player isn't a legal target right now.");
  if (safeNow(s)) throw new DemoError(`Safe hours (${safeNow(s)!.label}). Splashes don't count right now.`);
  if (openClaimOn(s, victimId)) throw new DemoError("Someone already has an open claim on them.");
  s.claims.unshift({
    id: uid("c"), attackerId: ME, victimId, reason: why, status: "pending",
    mediaUrl: media?.url, mediaType: media?.type, caption: caption?.trim() || undefined,
    occurredAt: s.now, createdAt: s.now,
  });
  return s;
}

/** Victim confirms or disputes a claim against them. */
export function respond(s0: DemoState, claimId: string, accept: boolean, reason?: string): DemoState {
  const s = clone(s0);
  const c = s.claims.find((x) => x.id === claimId);
  if (!c || c.status !== "pending") throw new DemoError("That claim is already closed.");
  if (accept) approve(s, c);
  else {
    if (!reason?.trim()) throw new DemoError("Say why you're disputing it.");
    c.status = "disputed";
    c.dispute = reason.trim();
    note(s, "dispute", `${player(s, c.victimId).name} disputed a splash. Review it in Mod.`);
  }
  return s;
}

/** Mod decision on a pending or disputed claim. */
export function resolve(s0: DemoState, claimId: string, ok: boolean): DemoState {
  const s = clone(s0);
  const c = s.claims.find((x) => x.id === claimId);
  if (!c || (c.status !== "pending" && c.status !== "disputed")) throw new DemoError("That claim is already closed.");
  if (ok) approve(s, c);
  else {
    c.status = "rejected";
    c.resolvedAt = s.now;
    if (c.attackerId === ME) note(s, "claim_rejected", "A moderator rejected your splash claim.");
  }
  return s;
}

function approve(s: DemoState, c: Claim) {
  if (!isAlive(s, c.victimId) || s.status !== "active") {
    c.status = "rejected";
    c.resolvedAt = s.now;
    return;
  }
  const attackerTeam = player(s, c.attackerId).teamId;
  const before = myTarget(s)?.team.id;
  s.engine = eliminate(withPurge(s), c.attackerId, c.victimId, { approved: true });
  s.engine.purge = false;
  // a splash clears an inactivity bounty on the attacker's team
  s.engine.bounties = s.engine.bounties.filter((b) => b !== attackerTeam);
  assertRingIntegrity(s.engine);
  c.status = "approved";
  c.resolvedAt = s.now;
  s.players.filter((p) => p.teamId === attackerTeam).forEach((p) => (p.lastSplashAt = c.occurredAt));
  s.posts.unshift({ claimId: c.id, hidden: false, reactions: { splash: [], fire: [], skull: [], laugh: [], cap: [] }, comments: [] });

  if (c.victimId === ME) note(s, "out", "You got soaked. You're out, but you can still watch the feed.");
  if (c.attackerId === ME) note(s, "splash", `Splash confirmed on ${player(s, c.victimId).name}.`);
  const after = myTarget(s)?.team.id;
  if (after && after !== before) {
    s.revealedTarget = null;
    note(s, "new_target", "You have a new target. Tap your card to reveal it.");
  }
  const w = winner(s.engine);
  if (w) {
    s.status = "ended";
    note(s, "game_over", `${team(s, w).name} won the game.`);
  }
}

export function startPurge(s0: DemoState, minutes: number): DemoState {
  const s = clone(s0);
  s.purge = { startsAt: s.now, endsAt: s.now + minutes * 60_000 };
  s.chat.push({
    id: uid("m"), teamId: null, playerId: ME, kind: "broadcast", pinned: true, at: s.now,
    body: `PURGE for ${minutes} min. No safe hours, no safe items. Everyone is fair game.`,
  });
  note(s, "purge", `Purge is live for ${minutes} minutes.`);
  return s;
}
export function endPurge(s0: DemoState): DemoState {
  const s = clone(s0);
  s.purge = null;
  return s;
}

export function placeBounty(s0: DemoState, teamId: string): DemoState {
  const s = clone(s0);
  if (!s.engine.bounties.includes(teamId) && s.engine.ring.includes(teamId)) {
    s.engine.bounties.push(teamId);
    if (teamId === me(s).teamId) note(s, "bounty", "A bounty is on your head. Anyone can soak you now.");
  }
  return s;
}

export function sendChat(s0: DemoState, body: string, teamOnly: boolean): DemoState {
  const s = clone(s0);
  const text = body.trim().slice(0, 500);
  if (!text) return s0;
  s.chat.push({ id: uid("m"), teamId: teamOnly ? me(s).teamId : null, playerId: ME, body: text, at: s.now, kind: "chat" });
  return s;
}
export function togglePin(s0: DemoState, msgId: string): DemoState {
  const s = clone(s0);
  const m = s.chat.find((x) => x.id === msgId);
  if (m) m.pinned = !m.pinned;
  return s;
}

export function react(s0: DemoState, claimId: string, emoji: Emoji): DemoState {
  const s = clone(s0);
  const p = s.posts.find((x) => x.claimId === claimId);
  if (!p) return s0;
  const list = p.reactions[emoji];
  p.reactions[emoji] = list.includes(ME) ? list.filter((x) => x !== ME) : [...list, ME];
  return s;
}
export function comment(s0: DemoState, claimId: string, body: string): DemoState {
  const s = clone(s0);
  const p = s.posts.find((x) => x.claimId === claimId);
  const text = body.trim().slice(0, 300);
  if (!p || !text) return s0;
  p.comments.push({ id: uid("k"), playerId: ME, body: text, at: s.now });
  return s;
}
export function hidePost(s0: DemoState, claimId: string): DemoState {
  const s = clone(s0);
  const p = s.posts.find((x) => x.claimId === claimId);
  if (p) p.hidden = !p.hidden;
  return s;
}

export function setLocation(s0: DemoState, mode: LocationMode, pos?: { lat: number; lng: number }): DemoState {
  const s = clone(s0);
  const m = me(s);
  m.locationMode = mode;
  if (pos) {
    // first fix: move the whole demo town around the player so the radar makes sense
    if (s.center.lat === 32.0853 && s.center.lng === 34.7818) {
      const dLat = pos.lat - s.center.lat, dLng = pos.lng - s.center.lng;
      s.players.forEach((p) => { p.lat += dLat; p.lng += dLng; });
      s.center = pos;
    }
    m.lat = pos.lat;
    m.lng = pos.lng;
  }
  return s;
}

export function markRead(s0: DemoState): DemoState {
  const s = clone(s0);
  s.notes.forEach((n) => (n.read = true));
  return s;
}

// ───────────────────────── bots + clock ─────────────────────────

/** Advance the game clock and let bots act. */
export function tick(s0: DemoState, minutes: number): DemoState {
  if (s0.status !== "active") return s0;
  const s = clone(s0);
  s.now += minutes * 60_000;
  if (s.purge && s.now >= s.purge.endsAt) {
    s.purge = null;
    note(s, "purge_over", "The purge is over. Safe rules are back.");
  }

  // drift bot positions a little
  s.players.forEach((p) => { if (p.isBot) { p.lat = jitter(p.lat, 0.002); p.lng = jitter(p.lng, 0.002); } });

  // bounty sweep
  for (const unit of s.engine.ring) {
    const members = s.players.filter((p) => p.teamId === unit);
    const last = Math.max(s.startedAt, ...members.map((p) => p.lastSplashAt ?? 0));
    if (s.now - last > s.bountyHours * 3_600_000 && !s.engine.bounties.includes(unit)) {
      s.engine.bounties.push(unit);
      if (unit === me(s).teamId) note(s, "bounty", `No splash in ${s.bountyHours}h. You have a bounty: anyone can soak you.`);
    }
  }

  // bots answer claims made against them
  for (const c of s.claims) {
    if (c.status !== "pending" || c.victimId === ME || c.createdAt >= s.now) continue;
    if (Math.random() < 0.75) approve(s, c);
    else {
      c.status = "disputed";
      c.dispute = pick(DISPUTES);
      note(s, "dispute", `${player(s, c.victimId).name} disputed a splash. Review it in Mod.`);
    }
    if (s.status !== "active") return s;
  }

  // bots hunt
  const attempts = Math.max(1, Math.round((minutes / 60) * 1.2));
  for (let i = 0; i < attempts && s.status === "active"; i++) {
    if (safeNow(s) || Math.random() > (purgeOn(s) ? 0.9 : 0.45)) continue;
    const bots = s.players.filter((p) => p.isBot && isAlive(s, p.id));
    if (!bots.length) break;
    const a = pick(bots);
    const st = withPurge(s);
    const victims = s.players.filter((v) => splashReason(st, a.id, v.id) && !openClaimOn(s, v.id));
    if (!victims.length) continue;
    // bots prefer their real target
    const own = victims.filter((v) => targetOf(st, a.teamId) === v.teamId);
    const v = own.length && Math.random() < 0.8 ? pick(own) : pick(victims);
    s.claims.unshift({
      id: uid("c"), attackerId: a.id, victimId: v.id, reason: splashReason(st, a.id, v.id)!,
      status: "pending", occurredAt: s.now, createdAt: s.now, caption: pick(CAPTIONS),
    });
    if (v.id === ME) note(s, "claim", `${a.name} says they soaked you. Confirm or dispute it.`);
  }

  // bots talk
  if (Math.random() < Math.min(0.6, minutes / 60)) {
    const b = pick(s.players.filter((p) => p.isBot && isAlive(s, p.id)).concat(s.players.filter((p) => p.isBot)));
    const teamOnly = s.teamSize > 1 && Math.random() < 0.3;
    s.chat.push({ id: uid("m"), teamId: teamOnly ? b.teamId : null, playerId: b.id, body: pick(BOT_CHAT), at: s.now, kind: "chat" });
  }
  // bots react to recent posts
  for (const p of s.posts.slice(0, 3)) {
    const b = pick(s.players.filter((x) => x.isBot));
    const e = pick(EMOJIS);
    if (Math.random() < 0.4 && !p.reactions[e].includes(b.id)) p.reactions[e].push(b.id);
  }
  s.chat = s.chat.slice(-200);
  return s;
}
