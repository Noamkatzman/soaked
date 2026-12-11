import { describe, expect, it } from "vitest";
import { assertRingIntegrity } from "@/engine/ring";
import * as D from "./store";

describe("demo store", () => {
  for (const mode of ["solo", "duo", "squad"] as const) {
    it(`${mode}: bots + mod + me play to a winner without breaking the ring`, () => {
      for (let run = 0; run < 15; run++) {
        let s = D.newDemo({ mode, myName: "Tester" });
        for (let i = 0; i < 3000 && s.status === "active"; i++) {
          if (i % 40 === 0) s = D.startPurge(s, 60);
          s = D.tick(s, 60);
          // I answer claims on me and clear the mod queue
          for (const c of s.claims) {
            if (c.status === "pending" && c.victimId === D.ME) s = D.respond(s, c.id, Math.random() < 0.5, "duck");
          }
          for (const c of s.claims) if (c.status === "disputed") s = D.resolve(s, c.id, Math.random() < 0.6);
          // I hunt too
          const v = D.legalVictims(s)[0];
          if (v && !D.safeNow(s) && Math.random() < 0.3) s = D.submitClaim(s, v.p.id);
          assertRingIntegrity(s.engine);
          const t = D.myTarget(s);
          if (t) expect(t.team.id).not.toBe(D.me(s).teamId);
        }
        expect(s.status).toBe("ended");
      }
    });
  }
});
