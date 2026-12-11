/**
 * SOAKED target engine (pure, no I/O).
 *
 * The game is one hidden ring of "units". A unit is a team; in solo games every
 * player is a team of one. Each unit hunts the next unit in the ring, so a unit
 * can never draw itself or a teammate. When a unit's last player is out, it
 * leaves the ring and its hunter inherits its target.
 *
 * The SQL functions in supabase/migrations mirror this file. Tests run both.
 */

export type Player = { id: string; unitId: string; alive: boolean };

export type GameState = {
  /** Alive units in hunting order: ring[i] hunts ring[i + 1], last hunts first. */
  ring: string[];
  players: Player[];
  /** Purge: anyone may splash anyone who is not a teammate. */
  purge: boolean;
  /** Units with an open bounty: any other unit may splash them. */
  bounties: string[];
};

export type Rng = () => number;

export function shuffle<T>(items: readonly T[], rng: Rng = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function startGame(players: Player[], rng: Rng = Math.random): GameState {
  const units = [...new Set(players.filter((p) => p.alive).map((p) => p.unitId))];
  if (units.length < 2) throw new EngineError("need_two_teams", "A game needs at least two teams.");
  return { ring: shuffle(units, rng), players: players.map((p) => ({ ...p })), purge: false, bounties: [] };
}

export function targetOf(state: GameState, unitId: string): string | null {
  const i = state.ring.indexOf(unitId);
  if (i === -1 || state.ring.length < 2) return null;
  return state.ring[(i + 1) % state.ring.length];
}

export function hunterOf(state: GameState, unitId: string): string | null {
  const i = state.ring.indexOf(unitId);
  if (i === -1 || state.ring.length < 2) return null;
  return state.ring[(i - 1 + state.ring.length) % state.ring.length];
}

export function winner(state: GameState): string | null {
  return state.ring.length === 1 ? state.ring[0] : null;
}

export class EngineError extends Error {
  constructor(public code: string, message: string) {
    super(message);
  }
}

/** Why an attacker may splash a victim, or null if they may not. */
export function splashReason(
  state: GameState,
  attackerId: string,
  victimId: string,
): "target" | "purge" | "bounty" | null {
  const a = state.players.find((p) => p.id === attackerId);
  const v = state.players.find((p) => p.id === victimId);
  if (!a || !v || !a.alive || !v.alive) return null;
  if (a.unitId === v.unitId) return null;
  if (targetOf(state, a.unitId) === v.unitId) return "target";
  if (state.bounties.includes(v.unitId)) return "bounty";
  if (state.purge) return "purge";
  return null;
}

/** Apply an approved elimination. Returns a new state; never mutates the input. */
export function eliminate(
  state: GameState, attackerId: string, victimId: string, opts: { approved?: boolean } = {},
): GameState {
  if (winner(state)) throw new EngineError("game_over", "The game is already over.");
  // An approved claim was legal when it was made; at approval only the victim must still be in.
  const v = state.players.find((p) => p.id === victimId);
  const a = state.players.find((p) => p.id === attackerId);
  const ok = opts.approved
    ? !!v?.alive && !!a && a.unitId !== v.unitId
    : !!splashReason(state, attackerId, victimId);
  if (!ok) {
    throw new EngineError("not_allowed", "That player is not a valid target right now.");
  }
  const players = state.players.map((p) => (p.id === victimId ? { ...p, alive: false } : { ...p }));
  const victimUnit = state.players.find((p) => p.id === victimId)!.unitId;
  const unitAlive = players.some((p) => p.unitId === victimUnit && p.alive);
  return {
    ...state,
    players,
    ring: unitAlive ? [...state.ring] : state.ring.filter((u) => u !== victimUnit),
    bounties: unitAlive ? [...state.bounties] : state.bounties.filter((u) => u !== victimUnit),
  };
}

/** Remove a player without a splash (quit, kicked). Keeps the ring closed. */
export function removePlayer(state: GameState, playerId: string): GameState {
  const players = state.players.map((p) => (p.id === playerId ? { ...p, alive: false } : { ...p }));
  const unit = state.players.find((p) => p.id === playerId)?.unitId;
  if (!unit) return state;
  const unitAlive = players.some((p) => p.unitId === unit && p.alive);
  return {
    ...state,
    players,
    ring: unitAlive ? [...state.ring] : state.ring.filter((u) => u !== unit),
    bounties: unitAlive ? [...state.bounties] : state.bounties.filter((u) => u !== unit),
  };
}

/** Throws if the ring is broken. Used by tests and by the demo after every step. */
export function assertRingIntegrity(state: GameState): void {
  const alivePlayerUnits = new Set(state.players.filter((p) => p.alive).map((p) => p.unitId));
  const ringSet = new Set(state.ring);
  if (ringSet.size !== state.ring.length) throw new Error("Duplicate unit in ring");
  for (const u of alivePlayerUnits) if (!ringSet.has(u)) throw new Error(`Alive unit ${u} missing from ring`);
  for (const u of ringSet) if (!alivePlayerUnits.has(u)) throw new Error(`Dead unit ${u} still in ring`);
  if (state.ring.length >= 2) {
    // Walking target links from any unit must visit every unit exactly once.
    const seen = new Set<string>();
    let cur = state.ring[0];
    for (let i = 0; i < state.ring.length; i++) {
      const t = targetOf(state, cur)!;
      if (t === cur) throw new Error(`Unit ${cur} targets itself`);
      seen.add(cur);
      cur = t;
    }
    if (cur !== state.ring[0] || seen.size !== state.ring.length) throw new Error("Ring is not one cycle");
  }
}
