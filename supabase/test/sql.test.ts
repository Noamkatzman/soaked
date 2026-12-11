/**
 * Runs the real migration in an in-memory Postgres (PGlite) with a tiny Supabase
 * auth stub, then plays games as real users through the RPCs. Checks:
 *  - the ring never breaks or self-targets (solo + duos, with disputes)
 *  - a player can never read the ring, locations or internal functions
 */
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";

const MIGRATION = ["0001_core.sql", "0003_caption.sql"]
  .map((f) => readFileSync(join(__dirname, "../migrations", f), "utf8")).join(String.fromCharCode(10));
const AUTH_STUB = `
  create role anon nologin; create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claims', true)::json ->> 'sub', '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  create role service_role nologin;
`;

let db: PGlite;
let seed = 1;
const rand = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pick = <T,>(xs: T[]) => xs[Math.floor(rand() * xs.length)];

async function asUser<T = Record<string, unknown>>(uid: string | null, sql: string, params: unknown[] = []) {
  await db.exec(`reset role; set role ${uid ? "authenticated" : "postgres"}; set search_path = soaked, public;`);
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [uid ? JSON.stringify({ sub: uid }) : ""]);
  try {
    return (await db.query<T>(sql, params)).rows;
  } finally {
    await db.exec("reset role;");
  }
}
const admin = <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
  db.query<T>(sql, params).then((r) => r.rows);

async function makeUsers(n: number) {
  const ids: string[] = [];
  for (let i = 0; i < n; i++) {
    const [{ id }] = await admin<{ id: string }>(
      `insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), $1, $2) returning id`,
      [`u${i}@test.dev`, JSON.stringify({ display_name: `Player ${i}` })],
    );
    ids.push(id);
  }
  return ids;
}

/** Ring checks done as the database owner. */
async function assertRing(gameId: string) {
  const rows = await admin<{ h: string; t: string }>(
    `select hunter_team_id h, target_team_id t from target_assignments where game_id = $1 and ended_at is null`, [gameId]);
  const alive = await admin<{ team_id: string }>(
    `select distinct team_id from game_players where game_id = $1 and alive`, [gameId]);
  if (alive.length <= 1) { expect(rows).toHaveLength(0); return; }
  expect(rows).toHaveLength(alive.length);
  const next = new Map(rows.map((r) => [r.h, r.t]));
  for (const r of rows) expect(r.h).not.toBe(r.t);
  let cur = rows[0].h; const seen = new Set<string>();
  for (let i = 0; i < rows.length; i++) { seen.add(cur); cur = next.get(cur)!; }
  expect(cur).toBe(rows[0].h);
  expect(seen.size).toBe(alive.length);
  expect(new Set(alive.map((a) => a.team_id))).toEqual(seen);
}

async function setupGame(mode: "solo" | "duo", users: string[]) {
  const [g] = await asUser<{ id: string; code: string }>(users[0],
    `select id, code from create_game('Test', $1)`, [mode]);
  if (mode === "solo") {
    for (const u of users.slice(1)) await asUser(u, `select join_game($1)`, [g.code]);
  } else {
    // host's team gets users[1]; then pairs
    const [hostTeam] = await asUser<{ team_id: string }>(users[0], `select team_id from game_players where user_id = auth.uid()`);
    await asUser(users[1], `select join_game($1, $2)`, [g.code, hostTeam.team_id]);
    for (let i = 2; i < users.length; i += 2) {
      const [p] = await asUser<{ team_id: string }>(users[i], `select (join_game($1, null, $2)).team_id`, [g.code, `Team ${i}`]);
      await asUser(users[i + 1], `select join_game($1, $2)`, [g.code, p.team_id]);
    }
  }
  await asUser(users[0], `select start_game($1)`, [g.id]);
  await admin(`update games set started_at = now() - interval '1 hour' where id = $1`, [g.id]);
  return g.id;
}

/** One random legal splash: a random alive player claims a random member of their own target team. */
async function oneSplash(gameId: string, users: string[], disputeRate: number) {
  const alive = await admin<{ user_id: string }>(`select user_id from game_players where game_id = $1 and alive`, [gameId]);
  const attacker = pick(alive).user_id;
  const [tgt] = await asUser<{ players: { id: string }[] }>(attacker, `select players from get_my_target($1)`, [gameId]);
  expect(tgt).toBeTruthy();
  const victim = pick(tgt.players).id;
  const [e] = await asUser<{ id: string }>(attacker,
    `select (submit_elimination($1, $2, now() - interval '1 minute')).id`, [gameId, victim]);
  const [{ user_id: victimUser }] = await admin<{ user_id: string }>(`select user_id from game_players where id = $1`, [victim]);
  if (rand() < disputeRate) {
    await asUser(victimUser, `select respond_to_claim($1, false, 'I had my floatie on')`, [e.id]);
    // host reviews; approve most
    await asUser(users[0], `select resolve_claim($1, $2)`, [e.id, rand() < 0.7]);
  } else {
    await asUser(victimUser, `select respond_to_claim($1, true)`, [e.id]);
  }
}

describe("SQL engine + security", () => {
  beforeEach(async () => {
    db = new PGlite();
    await db.exec(AUTH_STUB);
    await db.exec(MIGRATION);
    await db.exec("set search_path = soaked, public;");
  });

  it("10-player solo plays to one winner without breaking the ring", async () => {
    seed = 42;
    const users = await makeUsers(10);
    const gameId = await setupGame("solo", users);
    await assertRing(gameId);
    for (let i = 0; i < 200; i++) {
      const [{ status }] = await admin<{ status: string }>(`select status from games where id = $1`, [gameId]);
      if (status === "ended") break;
      await oneSplash(gameId, users, 0.3);
      await assertRing(gameId);
    }
    const [g] = await admin<{ status: string; winner_team_id: string }>(`select status, winner_team_id from games where id = $1`, [gameId]);
    expect(g.status).toBe("ended");
    expect(g.winner_team_id).toBeTruthy();
  }, 60_000);

  it("4-team duos with disputes never targets a teammate", async () => {
    seed = 7;
    const users = await makeUsers(8);
    const gameId = await setupGame("duo", users);
    for (let i = 0; i < 200; i++) {
      const [{ status }] = await admin<{ status: string }>(`select status from games where id = $1`, [gameId]);
      if (status === "ended") break;
      await assertRing(gameId);
      await oneSplash(gameId, users, 0.5);
    }
    await assertRing(gameId);
    const [g] = await admin<{ status: string }>(`select status from games where id = $1`, [gameId]);
    expect(g.status).toBe("ended");
  }, 60_000);

  it("a player cannot see the ring, who hunts them, or raw locations", async () => {
    seed = 3;
    const users = await makeUsers(6);
    const gameId = await setupGame("solo", users);
    const player = users[3];

    expect(await asUser(player, `select * from target_assignments`)).toHaveLength(0);
    await expect(asUser(player, `select * from player_locations`)).rejects.toThrow(/permission denied/);
    await expect(asUser(player, `select apply_elimination(gen_random_uuid(), null)`)).rejects.toThrow(/permission denied/);
    await expect(asUser(player, `select close_ring_if_out($1, gen_random_uuid())`, [gameId])).rejects.toThrow(/permission denied/);
    await expect(asUser(player, `select splash_reason(gen_random_uuid(), gen_random_uuid(), now())`)).rejects.toThrow(/permission denied/);

    const mine = await asUser<{ team_id: string; players: unknown[] }>(player, `select * from get_my_target($1)`, [gameId]);
    expect(mine).toHaveLength(1);
    // the roster carries no hunter/target columns
    const roster = await asUser<Record<string, unknown>>(player, `select * from game_players where game_id = $1`, [gameId]);
    expect(roster).toHaveLength(6);
    for (const k of Object.keys(roster[0])) expect(k).not.toMatch(/target|hunter/);

    // no shortcuts around the RPCs
    await expect(asUser(users[0], `update games set status = 'ended' where id = $1`, [gameId])).rejects.toThrow(/permission denied/);
    await expect(asUser(player, `update game_players set alive = true`)).rejects.toThrow(/permission denied/);
    await expect(asUser(player, `insert into eliminations (game_id, attacker_id, victim_id, reason, occurred_at, status)
      select game_id, id, id, 'target', now(), 'approved' from game_players limit 1`)).rejects.toThrow(/row-level security/);
    // host (staff) does see the full ring
    expect(await asUser(users[0], `select * from target_assignments where game_id = $1`, [gameId])).toHaveLength(6);
    // outsiders see nothing of the game
    const [outsider] = await makeUsers(1);
    expect(await asUser(outsider, `select * from games`)).toHaveLength(0);
    expect(await asUser(outsider, `select * from get_my_target($1)`, [gameId])).toHaveLength(0);
  }, 60_000);

  it("rejects bad claims: non-target, teammate, future time, duplicate, safe hours", async () => {
    seed = 11;
    const users = await makeUsers(4);
    const gameId = await setupGame("solo", users);
    const [{ players: [target] }] = await asUser<{ players: { id: string }[] }>(users[0], `select players from get_my_target($1)`, [gameId]);
    const others = await admin<{ id: string }>(
      `select id from game_players where game_id = $1 and user_id <> $2 and id <> $3`, [gameId, users[0], target.id]);

    await expect(asUser(users[0], `select submit_elimination($1, $2, now())`, [gameId, others[0].id])).rejects.toThrow(/not_your_target/);
    await expect(asUser(users[0], `select submit_elimination($1, $2, now() + interval '1 hour')`, [gameId, target.id])).rejects.toThrow(/time_in_future/);
    await expect(asUser(users[0], `select submit_elimination($1, $2, now(), 'someoneelse/x.jpg', 'photo')`, [gameId, target.id])).rejects.toThrow(/bad_media_path/);

    await admin(`insert into safe_rules (game_id, kind, label, start_time, end_time) values ($1, 'hours', 'All day', '00:00', '23:59:59')`, [gameId]);
    await expect(asUser(users[0], `select submit_elimination($1, $2, now())`, [gameId, target.id])).rejects.toThrow(/safe_hours/);
    // purge overrides safe hours and opens everyone up
    await asUser(users[0], `select start_purge($1, 30, now() - interval '1 minute')`, [gameId]);
    await asUser(users[0], `select submit_elimination($1, $2, now())`, [gameId, others[0].id]);
    await expect(asUser(users[0], `select submit_elimination($1, $2, now())`, [gameId, others[0].id])).rejects.toThrow(/claim_already_open/);
    // non-staff cannot purge
    await expect(asUser(users[1], `select start_purge($1, 30)`, [gameId])).rejects.toThrow(/not_staff/);
  }, 60_000);

  it("bounty sweep marks idle teams and radar blurs positions", async () => {
    seed = 5;
    const users = await makeUsers(4);
    const gameId = await setupGame("solo", users);
    await admin(`update games set bounty_hours = 1, started_at = now() - interval '2 hours' where id = $1`, [gameId]);
    expect((await asUser<{ n: number }>(users[2], `select bounty_sweep($1) n`, [gameId]))[0].n).toBe(4);
    expect((await asUser<{ n: number }>(users[2], `select bounty_sweep($1) n`, [gameId]))[0].n).toBe(0);

    await asUser(users[1], `select set_location($1, 'fuzzy', 32.08531, 34.78177)`, [gameId]);
    const radar = await asUser<{ lat: number; lng: number; exact: boolean; kind: string }>(users[2], `select * from get_radar($1)`, [gameId]);
    expect(radar).toHaveLength(1);
    expect(radar[0].kind).toBe("bounty");
    expect(radar[0].exact).toBe(false);
    expect(radar[0].lat).not.toBeCloseTo(32.08531, 4);
  }, 60_000);

  it("only the attacker can caption a pending claim", async () => {
    seed = 7;
    const users = await makeUsers(4);
    const gameId = await setupGame("solo", users);
    const [tgt] = await asUser<{ players: { id: string }[] }>(users[0], `select players from get_my_target($1)`, [gameId]);
    const [e] = await asUser<{ id: string }>(users[0], `select (submit_elimination($1, $2, now() - interval '1 minute')).id`, [gameId, tgt.players[0].id]);
    await asUser(users[0], `select set_claim_caption($1, $2)`, [e.id, "  got em by the lockers  "]);
    const [row] = await admin<{ caption: string }>(`select caption from eliminations where id = $1`, [e.id]);
    expect(row.caption).toBe("got em by the lockers");
    await expect(asUser(users[1], `select set_claim_caption($1, 'hijack')`, [e.id])).rejects.toThrow(/not_allowed/);
  });
});
