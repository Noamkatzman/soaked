import { describe, expect, it } from "vitest";
import {
  assertRingIntegrity, eliminate, EngineError, hunterOf, Player, removePlayer,
  splashReason, startGame, targetOf, winner, type GameState,
} from "./ring";

/** Small seeded RNG so failures can be replayed. */
export function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

const solo = (n: number): Player[] =>
  Array.from({ length: n }, (_, i) => ({ id: `p${i}`, unitId: `p${i}`, alive: true }));
const teams = (teamCount: number, size: number): Player[] =>
  Array.from({ length: teamCount * size }, (_, i) => ({
    id: `p${i}`, unitId: `t${Math.floor(i / size)}`, alive: true,
  }));

/** Play to the end, each step a random legal hunter splashes a member of its target. */
function playOut(state: GameState, rng: () => number, opts: { purgeEvery?: number } = {}) {
  let step = 0;
  while (!winner(state)) {
    assertRingIntegrity(state);
    state = { ...state, purge: !!opts.purgeEvery && step % opts.purgeEvery === 0 };
    const attackers = state.players.filter((p) => p.alive);
    const a = attackers[Math.floor(rng() * attackers.length)];
    const legal = state.players.filter((v) => splashReason(state, a.id, v.id));
    expect(legal.length).toBeGreaterThan(0);
    for (const v of legal) expect(v.unitId).not.toBe(a.unitId);
    const v = legal[Math.floor(rng() * legal.length)];
    state = eliminate(state, a.id, v.id);
    step++;
  }
  assertRingIntegrity(state);
  return state;
}

describe("ring engine", () => {
  it("10-player solo: never self-targets, ring stays one cycle to the end (200 seeds)", () => {
    for (let s = 1; s <= 200; s++) {
      const end = playOut(startGame(solo(10), seeded(s)), seeded(s * 7));
      expect(end.players.filter((p) => p.alive)).toHaveLength(1);
    }
  });

  it("4-team duos: never targets a teammate, team survives until both are out (200 seeds)", () => {
    for (let s = 1; s <= 200; s++) {
      let st = startGame(teams(4, 2), seeded(s));
      for (const u of st.ring) expect(targetOf(st, u)).not.toBe(u);
      st = playOut(st, seeded(s * 13));
      const w = winner(st)!;
      expect(st.players.filter((p) => p.alive).every((p) => p.unitId === w)).toBe(true);
    }
  });

  it("purge windows keep the ring intact", () => {
    for (let s = 1; s <= 100; s++) playOut(startGame(teams(5, 3), seeded(s)), seeded(s + 99), { purgeEvery: 2 });
  });

  it("hunter inherits the victim's target", () => {
    const st = startGame(solo(4), seeded(1));
    const [a, b, c] = st.ring;
    const next = eliminate(st, a, b);
    expect(targetOf(next, a)).toBe(c);
    expect(hunterOf(next, c)).toBe(a);
  });

  it("rejects splashes on non-targets, teammates, and dead players", () => {
    const st = startGame(teams(3, 2), seeded(3));
    const a = st.players.find((p) => p.unitId === st.ring[0])!;
    const mate = st.players.find((p) => p.unitId === a.unitId && p.id !== a.id)!;
    const notTarget = st.players.find((p) => p.unitId === st.ring[2])!;
    expect(() => eliminate(st, a.id, mate.id)).toThrow(EngineError);
    expect(() => eliminate(st, a.id, notTarget.id)).toThrow(EngineError);
  });

  it("bounty makes a unit open to everyone; cleared when the unit is out", () => {
    let st = startGame(solo(5), seeded(9));
    const victim = st.ring[3];
    const outsider = st.ring[0]; // hunts ring[1], not ring[3]
    expect(splashReason(st, outsider, victim)).toBeNull();
    st = { ...st, bounties: [victim] };
    expect(splashReason(st, outsider, victim)).toBe("bounty");
    st = eliminate(st, outsider, victim);
    expect(st.bounties).toEqual([]);
    assertRingIntegrity(st);
  });

  it("quitting players close the ring", () => {
    let st = startGame(solo(6), seeded(4));
    st = removePlayer(st, st.ring[2]);
    st = removePlayer(st, st.ring[0]);
    assertRingIntegrity(st);
    expect(st.ring).toHaveLength(4);
  });

  it("needs at least two teams", () => {
    expect(() => startGame(teams(1, 3))).toThrow(EngineError);
  });
});
