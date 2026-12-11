"use client";
/**
 * Real games: loads everything the signed-in player may see (RLS decides), keeps it fresh with
 * Supabase Realtime, and turns it into the same GameView/GameActions the demo uses.
 * The client never asks for the ring unless it is staff, and the server refuses it anyway.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PROOF_BUCKET, sb } from "@/lib/supabase";
import { t as tr } from "@/i18n";
import {
  EMOJIS, friendlyError, safeWindow,
  type ClaimV, type Emoji, type GameActions, type GameView, type LocationMode, type MsgV, type NoteV,
  type PlayerV, type PostV, type RadarPointV, type Reason, type SafeHoursV, type Status, type TeamV,
} from "./types";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;
export type LiveRaw = {
  uid: string;
  game: Row;
  teams: Row[];
  players: Row[];
  safeRules: Row[];
  target: Row | null;
  elims: Row[];
  posts: Row[];
  chat: Row[];
  notes: Row[];
  purge: Row | null;
  bounties: Row[];
  radar: Row[];
  ring: Row[] | null;
  media: Record<string, string>;
};

const DEFAULT_CENTER = { lat: 32.0853, lng: 34.7818 };
const t = (s: string | null | undefined) => (s ? new Date(s).getTime() : 0);
const hhmm = (s: string) => { const [h, m] = s.split(":").map(Number); return h + m / 60; };
const hueOf = (seed: string) => parseInt((seed || "0").slice(0, 6), 16) % 360;
const err = (e: { message: string } | null) => (e ? friendlyError(e.message) : null);
const revealKey = (gameId: string) => `soaked-reveal-${gameId}`;

async function load(gameId: string): Promise<LiveRaw> {
  const s = sb();
  const { data: auth } = await s.auth.getUser();
  if (!auth.user) throw new Error("not_signed_in");
  const uid = auth.user.id;

  const { data: game, error: gErr } = await s.from("games").select("*").eq("id", gameId).maybeSingle();
  if (gErr) throw gErr;
  if (!game) throw new Error("game_not_found");
  const active = game.status === "active";

  const [teams, players, safeRules, elims, posts, chat, notes, purge, bounties] = await Promise.all([
    s.from("teams").select("id, name").eq("game_id", gameId).order("created_at"),
    s.from("game_players").select("id, user_id, team_id, role, alive, location_mode, profiles(display_name, avatar_seed)").eq("game_id", gameId).order("joined_at"),
    s.from("safe_rules").select("*").eq("game_id", gameId),
    s.from("eliminations").select("*, disputes(reason)").eq("game_id", gameId).order("created_at", { ascending: false }).limit(200),
    s.from("feed_posts").select("id, elimination_id, hidden, created_at, reactions(player_id, emoji), comments(id, player_id, body, created_at)").eq("game_id", gameId).order("created_at", { ascending: false }).limit(100),
    s.from("chat_messages").select("*").eq("game_id", gameId).order("created_at", { ascending: false }).limit(200),
    s.from("notifications").select("*").eq("game_id", gameId).order("created_at", { ascending: false }).limit(50),
    s.from("purge_events").select("*").eq("game_id", gameId).order("ends_at", { ascending: false }).limit(1),
    s.from("bounties").select("team_id").eq("game_id", gameId).is("cleared_at", null),
  ]);
  for (const r of [teams, players, safeRules, elims, posts, chat, notes, purge, bounties]) if (r.error) throw r.error;

  const meRow = players.data!.find((p) => p.user_id === uid);
  if (!meRow) throw new Error("not_in_game");
  const staff = meRow.role !== "player";

  const [target, radar, ring] = await Promise.all([
    active ? s.rpc("get_my_target", { p_game: gameId }) : Promise.resolve({ data: [], error: null }),
    active ? s.rpc("get_radar", { p_game: gameId }) : Promise.resolve({ data: [], error: null }),
    staff ? s.from("target_assignments").select("hunter_team_id, target_team_id").eq("game_id", gameId).is("ended_at", null) : Promise.resolve({ data: null, error: null }),
  ]);
  for (const r of [target, radar, ring]) if (r.error) throw r.error;

  // Short-lived signed URLs for the proof clips this player may see (storage policy re-checks).
  const paths = elims.data!.map((e) => e.media_path).filter(Boolean) as string[];
  const media: Record<string, string> = {};
  if (paths.length) {
    const { data } = await s.storage.from(PROOF_BUCKET).createSignedUrls(paths, 3600);
    for (const d of data ?? []) if (d.signedUrl && d.path) media[d.path] = d.signedUrl;
  }

  return {
    uid, game, teams: teams.data!, players: players.data!, safeRules: safeRules.data!,
    target: (target.data as Row[])?.[0] ?? null, elims: elims.data!, posts: posts.data!,
    chat: chat.data!.reverse(), notes: notes.data!, purge: purge.data![0] ?? null,
    bounties: bounties.data!, radar: radar.data as Row[], ring: ring.data as Row[] | null, media,
  };
}

export function toView(r: LiveRaw, now: number, revealedTeam: string | null, myPos: { lat: number; lng: number } | null): GameView {
  const g = r.game;
  const meRow = r.players.find((p) => p.user_id === r.uid)!;
  const purge = r.purge && now >= t(r.purge.starts_at) && now < t(r.purge.ends_at)
    ? { startsAt: t(r.purge.starts_at), endsAt: t(r.purge.ends_at) } : null;
  const safeHours: SafeHoursV[] = r.safeRules.filter((x) => x.kind === "hours")
    .map((x) => ({ label: x.label, days: x.days, start: hhmm(x.start_time), end: hhmm(x.end_time) }));
  const safeNow = g.status === "active" ? safeWindow(safeHours, now, !!purge) : null;
  const bountyTeams = r.bounties.map((b) => b.team_id as string);

  const players: PlayerV[] = r.players.map((p) => {
    const prof = Array.isArray(p.profiles) ? p.profiles[0] : p.profiles;
    let status: Status = "alive";
    if (g.status === "ended" && p.team_id === g.winner_team_id) status = "winner";
    else if (!p.alive) status = "out";
    else if (bountyTeams.includes(p.team_id)) status = "bounty";
    else if (safeNow) status = "safe";
    return { id: p.id, name: prof?.display_name ?? "?", hue: hueOf(prof?.avatar_seed), teamId: p.team_id, alive: p.alive, status };
  });
  const pv = (id: string) => players.find((p) => p.id === id);
  const teams: TeamV[] = r.teams.map((x) => ({ id: x.id, name: x.name }));

  const tgt = r.target;
  const myTarget = tgt?.team_id
    ? { team: { id: tgt.team_id, name: tgt.team_name }, players: (tgt.players as Row[]).map((p) => pv(p.id)).filter(Boolean) as PlayerV[] }
    : null;

  // Who I can claim: my target, any bounty team, and everyone during a purge. The server re-checks.
  const legal = new Map<string, { p: PlayerV; why: Reason }>();
  if (meRow.alive && g.status === "active") {
    for (const p of myTarget?.players ?? []) if (p.alive) legal.set(p.id, { p, why: "target" });
    for (const p of players) {
      if (!p.alive || p.teamId === meRow.team_id || legal.has(p.id)) continue;
      if (bountyTeams.includes(p.teamId)) legal.set(p.id, { p, why: "bounty" });
      else if (purge) legal.set(p.id, { p, why: "purge" });
    }
  }

  const claims: ClaimV[] = r.elims.map((e) => {
    const d = Array.isArray(e.disputes) ? e.disputes[0] : e.disputes;
    return {
      id: e.id, attackerId: e.attacker_id, victimId: e.victim_id, reason: e.reason, status: e.status,
      mediaUrl: e.media_path ? r.media[e.media_path] : undefined, mediaType: e.media_type ?? undefined,
      caption: e.caption ?? undefined, occurredAt: t(e.occurred_at), createdAt: t(e.created_at), dispute: d?.reason,
    };
  });

  const posts: PostV[] = r.posts.map((f) => {
    const reactions = Object.fromEntries(EMOJIS.map((e) => [e, [] as string[]])) as Record<Emoji, string[]>;
    for (const x of f.reactions ?? []) reactions[x.emoji as Emoji]?.push(x.player_id);
    return {
      claimId: f.elimination_id, hidden: f.hidden, reactions,
      comments: ((f.comments ?? []) as Row[]).sort((a, b) => t(a.created_at) - t(b.created_at))
        .map((c) => ({ id: c.id, playerId: c.player_id, body: c.body, at: t(c.created_at) })),
    };
  });

  const chat: MsgV[] = r.chat.map((m) => ({
    id: m.id, teamId: m.team_id, playerId: m.player_id, body: m.body, at: t(m.created_at), kind: m.kind, pinned: m.pinned,
  }));

  const N = tr().notes;
  const notes: NoteV[] = r.notes.map((n) => {
    const known = N[n.kind];
    return { id: n.id, kind: n.kind, body: typeof known === "string" ? known : n.body, at: t(n.created_at), read: !!n.read_at };
  });
  // The server has no "you scored" alert, so my approved claims become one (drives the splash burst).
  for (const c of claims) {
    if (c.attackerId === meRow.id && c.status === "approved") {
      notes.push({ id: `splash-${c.id}`, kind: "splash", body: N.splash(pv(c.victimId)?.name ?? ""), at: c.createdAt, read: true });
    }
  }
  notes.sort((a, b) => b.at - a.at);

  const radar: RadarPointV[] = r.radar.map((p) => ({ id: p.player_id, name: p.name, kind: p.kind, lat: p.lat, lng: p.lng, exact: p.exact }));
  const center = myPos ?? (radar[0] ? { lat: radar[0].lat, lng: radar[0].lng } : DEFAULT_CENTER);

  return {
    kind: "live",
    meId: meRow.id,
    isStaff: meRow.role !== "player",
    gameName: g.name,
    code: g.code,
    status: g.status,
    teamSize: g.team_size,
    now,
    players,
    teams,
    winnerTeamId: g.winner_team_id,
    myTarget,
    revealed: !!myTarget && revealedTeam === myTarget.team.id,
    legalVictims: [...legal.values()],
    claims,
    posts,
    chat,
    notes,
    purge,
    safeNow,
    safeHours,
    safeItems: g.safe_items ?? [],
    bountyHours: g.bounty_hours,
    bounties: bountyTeams,
    radar,
    center,
    myLocation: { mode: meRow.location_mode as LocationMode, lat: myPos?.lat, lng: myPos?.lng },
    ring: r.ring ? r.ring.map((x) => ({ hunter: x.hunter_team_id, target: x.target_team_id })) : null,
  };
}

export function useLiveGame(gameId: string) {
  const [raw, setRaw] = useState<LiveRaw | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [revealed, setRevealed] = useState<string | null>(() =>
    typeof window === "undefined" ? null : localStorage.getItem(revealKey(gameId)));
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const reload = useCallback(async () => {
    try { setRaw(await load(gameId)); setError(null); }
    catch (e) { setError(friendlyError((e as Error).message ?? String(e))); }
  }, [gameId]);
  const soon = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(reload, 350);
  }, [reload]);

  // First load + realtime. RLS also filters what realtime sends.
  useEffect(() => {
    const first = setTimeout(reload, 0);
    const s = sb();
    const ch = s.channel(`game-${gameId}`);
    for (const table of ["games", "game_players", "eliminations", "feed_posts", "chat_messages", "purge_events", "bounties"]) {
      ch.on("postgres_changes", { event: "*", schema: "soaked", table, filter: table === "games" ? `id=eq.${gameId}` : `game_id=eq.${gameId}` }, soon);
    }
    ch.on("postgres_changes", { event: "*", schema: "soaked", table: "reactions" }, soon);
    ch.on("postgres_changes", { event: "*", schema: "soaked", table: "comments" }, soon);
    ch.on("postgres_changes", { event: "*", schema: "soaked", table: "notifications" }, soon);
    ch.subscribe();
    return () => { clearTimeout(first); if (timer.current) clearTimeout(timer.current); s.removeChannel(ch); };
  }, [gameId, reload, soon]);

  const status = raw?.game.status;
  const meRow = raw?.players.find((p) => p.user_id === raw.uid);
  const locMode = meRow?.location_mode as LocationMode | undefined;

  // Clock (safe hours, purge countdown), plus a periodic refresh for radar and bounty sweeps.
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 30_000);
    const refresh = setInterval(() => {
      if (document.visibilityState !== "visible" || status !== "active") return;
      sb().rpc("bounty_sweep", { p_game: gameId }).then(() => reload());
    }, 120_000);
    return () => { clearInterval(tick); clearInterval(refresh); };
  }, [gameId, status, reload]);

  // While sharing location, send a fresh fix every 2 minutes (only while the app is open).
  useEffect(() => {
    if (!locMode || locMode === "off" || status !== "active" || !navigator.geolocation) return;
    const send = () => navigator.geolocation.getCurrentPosition((p) => {
      const at = { lat: p.coords.latitude, lng: p.coords.longitude };
      setPos(at);
      sb().rpc("set_location", { p_game: gameId, p_mode: locMode, p_lat: at.lat, p_lng: at.lng });
    }, () => {}, { timeout: 8000, maximumAge: 60_000 });
    const iv = setInterval(() => { if (document.visibilityState === "visible") send(); }, 120_000);
    return () => clearInterval(iv);
  }, [gameId, locMode, status]);

  const view = useMemo(() => (raw && raw.game.status !== "lobby" ? toView(raw, now, revealed, pos) : null), [raw, now, revealed, pos]);

  const actions = useMemo<GameActions>(() => {
    const s = sb();
    const done = async (p: PromiseLike<{ error: { message: string } | null }>) => { const r = await p; if (!r.error) soon(); return err(r.error); };
    const postOf = (claimId: string) => raw?.posts.find((f) => f.elimination_id === claimId);
    const myId = meRow?.id as string;
    return {
      reveal: async () => {
        const team = raw?.target?.team_id as string | undefined;
        if (!team) return null;
        localStorage.setItem(revealKey(gameId), team);
        setRevealed(team);
        return null;
      },
      submitClaim: async (victimId, media, caption) => {
        const ext = media.type === "video" ? (media.blob.type.includes("webm") ? "webm" : media.blob.type.includes("quicktime") ? "mov" : "mp4") : "jpg";
        const path = `${gameId}/${raw!.uid}/${crypto.randomUUID()}.${ext}`;
        const up = await s.storage.from(PROOF_BUCKET).upload(path, media.blob, { contentType: media.blob.type || "image/jpeg", upsert: false });
        if (up.error) return friendlyError(up.error.message);
        const { data, error } = await s.rpc("submit_elimination", {
          p_game: gameId, p_victim: victimId, p_occurred_at: new Date().toISOString(),
          p_media_path: path, p_media_type: media.type, p_lat: pos?.lat ?? null, p_lng: pos?.lng ?? null,
        });
        if (error) { await s.storage.from(PROOF_BUCKET).remove([path]); return friendlyError(error.message); }
        const id = (Array.isArray(data) ? data[0] : data)?.id;
        if (caption.trim() && id) await s.rpc("set_claim_caption", { p_elim: id, p_caption: caption });
        soon();
        return null;
      },
      respond: (id, accept, reason) => done(s.rpc("respond_to_claim", { p_elim: id, p_accept: accept, p_reason: reason ?? null })),
      resolve: (id, ok) => done(s.rpc("resolve_claim", { p_elim: id, p_approve: ok })),
      startPurge: (m) => done(s.rpc("start_purge", { p_game: gameId, p_minutes: m })),
      endPurge: () => done(s.rpc("end_purge", { p_game: gameId })),
      placeBounty: (team) => done(s.rpc("place_bounty", { p_game: gameId, p_team: team })),
      sendChat: (body, teamOnly, broadcast) => {
        const text = body.trim().slice(0, 500);
        if (!text) return Promise.resolve(null);
        return done(s.from("chat_messages").insert({
          game_id: gameId, team_id: teamOnly ? meRow?.team_id : null, player_id: myId, body: text,
          kind: broadcast && !teamOnly ? "broadcast" : "chat",
        }));
      },
      togglePin: (msgId) => {
        const m = raw?.chat.find((x) => x.id === msgId);
        return done(s.from("chat_messages").update({ pinned: !m?.pinned }).eq("id", msgId));
      },
      react: (claimId, emoji) => {
        const f = postOf(claimId);
        if (!f) return Promise.resolve(null);
        const mine = (f.reactions ?? []).some((x: Row) => x.player_id === myId && x.emoji === emoji);
        return done(mine
          ? s.from("reactions").delete().match({ post_id: f.id, player_id: myId, emoji })
          : s.from("reactions").insert({ post_id: f.id, player_id: myId, emoji }));
      },
      comment: (claimId, body) => {
        const f = postOf(claimId);
        const text = body.trim().slice(0, 300);
        if (!f || !text) return Promise.resolve(null);
        return done(s.from("comments").insert({ post_id: f.id, player_id: myId, body: text }));
      },
      hidePost: (claimId) => {
        const f = postOf(claimId);
        return f ? done(s.from("feed_posts").update({ hidden: !f.hidden }).eq("id", f.id)) : Promise.resolve(null);
      },
      report: async (claimId, reason) => {
        const f = postOf(claimId);
        if (!f) return null;
        const { error } = await s.from("reports").insert({ post_id: f.id, reporter_id: myId, reason });
        return error && !error.message.includes("duplicate") ? friendlyError(error.message) : null;
      },
      setLocation: async (mode, p) => {
        if (p) setPos(p);
        if (mode === "off") setPos(null);
        return done(s.rpc("set_location", { p_game: gameId, p_mode: mode, p_lat: p?.lat ?? null, p_lng: p?.lng ?? null }));
      },
      markRead: () => done(s.from("notifications").update({ read_at: new Date().toISOString() }).eq("game_id", gameId).is("read_at", null)),
    };
  }, [raw, meRow, gameId, pos, soon]);

  return { raw, view, actions, error, reload };
}
