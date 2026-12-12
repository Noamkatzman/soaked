import { describe, expect, it } from "vitest";
import { pushMessage } from "./pushText";

const n = { kind: "claim", body: "Someone says they soaked you.", game_id: "g1", game_name: "Class Splash" };

describe("pushMessage", () => {
  it("uses Hebrew by default and links to the game", () => {
    const m = pushMessage(n, "he");
    expect(m.body).toBe("מישהו טוען שהרטיב אותך. תאשרו או תערערו.");
    expect(m).toMatchObject({ title: "Class Splash", url: "/g/g1", dir: "rtl", lang: "he" });
  });
  it("uses English for English phones", () => {
    expect(pushMessage(n, "en")).toMatchObject({ body: "Someone says they soaked you. Confirm or dispute it.", dir: "ltr" });
  });
  it("keeps the server text for unknown kinds and falls back without a game", () => {
    const m = pushMessage({ ...n, kind: "mystery", game_id: null, game_name: null }, "xx");
    expect(m).toMatchObject({ body: n.body, title: "SOAKED", url: "/games", lang: "he" });
  });
});
