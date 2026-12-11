/**
 * What every game screen reads (GameView) and can do (GameActions).
 * Demo Mode and real Supabase games both produce these, so the screens are shared.
 * A GameView never contains the target ring unless the viewer is staff.
 */
import type { PreparedMedia } from "@/lib/media";

export type Status = "alive" | "out" | "bounty" | "safe" | "winner";
export type Emoji = "splash" | "fire" | "skull" | "laugh" | "cap";
export const EMOJIS: Emoji[] = ["splash", "fire", "skull", "laugh", "cap"];
export type LocationMode = "off" | "fuzzy" | "exact_on_bounty";
export type Reason = "target" | "bounty" | "purge";

export type PlayerV = { id: string; name: string; hue: number; teamId: string; alive: boolean; status: Status };
export type TeamV = { id: string; name: string };
export type ClaimV = {
  id: string; attackerId: string; victimId: string; reason: Reason;
  status: "pending" | "disputed" | "approved" | "rejected";
  mediaUrl?: string; mediaType?: "photo" | "video"; caption?: string;
  occurredAt: number; createdAt: number; dispute?: string;
};
export type PostV = {
  claimId: string; hidden: boolean;
  reactions: Record<Emoji, string[]>;
  comments: { id: string; playerId: string; body: string; at: number }[];
};
export type MsgV = { id: string; teamId: string | null; playerId: string; body: string; at: number; kind: "chat" | "broadcast"; pinned?: boolean };
export type NoteV = { id: string; kind: string; body: string; at: number; read: boolean };
export type SafeHoursV = { label: string; days: number[]; start: number; end: number };
export type RadarPointV = { id: string; name: string; kind: "team" | "bounty" | "purge"; lat: number; lng: number; exact: boolean };

export type GameView = {
  kind: "demo" | "live";
  meId: string;
  isStaff: boolean;
  gameName: string;
  code: string;
  status: "lobby" | "active" | "ended";
  teamSize: number;
  now: number;
  players: PlayerV[];
  teams: TeamV[];
  winnerTeamId: string | null;
  myTarget: { team: TeamV; players: PlayerV[] } | null;
  revealed: boolean;
  legalVictims: { p: PlayerV; why: Reason }[];
  claims: ClaimV[];
  posts: PostV[];
  chat: MsgV[];
  notes: NoteV[];
  purge: { startsAt: number; endsAt: number } | null;
  safeNow: SafeHoursV | null;
  safeHours: SafeHoursV[];
  safeItems: string[];
  bountyHours: number;
  bounties: string[];
  radar: RadarPointV[];
  center: { lat: number; lng: number };
  myLocation: { mode: LocationMode; lat?: number; lng?: number };
  /** staff only: hunter team -> target team */
  ring: { hunter: string; target: string }[] | null;
};

/** Every action resolves to an error message for the UI, or null on success. */
export type GameActions = {
  reveal(): Promise<string | null>;
  submitClaim(victimId: string, media: PreparedMedia, caption: string): Promise<string | null>;
  respond(claimId: string, accept: boolean, reason?: string): Promise<string | null>;
  resolve(claimId: string, approve: boolean): Promise<string | null>;
  startPurge(minutes: number): Promise<string | null>;
  endPurge(): Promise<string | null>;
  placeBounty(teamId: string): Promise<string | null>;
  sendChat(body: string, teamOnly: boolean, broadcast?: boolean): Promise<string | null>;
  togglePin(msgId: string): Promise<string | null>;
  react(claimId: string, emoji: Emoji): Promise<string | null>;
  comment(claimId: string, body: string): Promise<string | null>;
  hidePost(claimId: string): Promise<string | null>;
  report(claimId: string, reason: string): Promise<string | null>;
  setLocation(mode: LocationMode, pos?: { lat: number; lng: number }): Promise<string | null>;
  markRead(): Promise<string | null>;
};

export const player = (v: GameView, id: string) => v.players.find((p) => p.id === id);
export const team = (v: GameView, id: string) => v.teams.find((t) => t.id === id);
export const me = (v: GameView) => player(v, v.meId)!;
export const purgeOn = (v: GameView) => !!v.purge && v.now >= v.purge.startsAt && v.now < v.purge.endsAt;

/** Safe-hours window that covers `at` (local time), unless a purge is on. */
export function safeWindow(rules: SafeHoursV[], at: number, purge: boolean): SafeHoursV | null {
  if (purge) return null;
  const d = new Date(at);
  const h = d.getHours() + d.getMinutes() / 60;
  return rules.find((r) => r.days.includes(d.getDay()) && h >= r.start && h < r.end) ?? null;
}

/** Turn RPC/DB error codes into words. */
export function friendlyError(msg: string): string {
  const map: Record<string, string> = {
    not_your_target: "That player isn't a legal target right now.",
    safe_hours: "It's safe hours. Splashes don't count right now.",
    safe_zone: "That spot is a safe zone.",
    claim_already_open: "Someone already has an open claim on them.",
    time_in_future: "Your phone's clock looks wrong.",
    too_old: "Claims must be sent within 24 hours.",
    bad_media_path: "Upload failed. Try again.",
    not_staff: "Only mods can do that.",
    not_host: "Only the host can do that.",
    need_two_teams: "You need at least two teams to start.",
    game_not_found: "No game with that code.",
    game_already_started: "That game already started. Ask the host.",
    team_full: "That team is full.",
    team_not_found: "That team link is broken. Ask for a new one.",
    reason_required: "Say why you're disputing it.",
    claim_closed: "That claim is already closed.",
    not_signed_in: "Sign in first.",
  };
  const code = Object.keys(map).find((k) => msg.includes(k));
  return code ? map[code] : msg;
}
