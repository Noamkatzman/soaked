import { en, he } from "@/i18n/dict";

export type PushIn = { kind: string; body: string; game_id: string | null; game_name: string | null };
export type PushOut = { title: string; body: string; url: string; tag: string; lang: "he" | "en"; dir: "rtl" | "ltr" };

/** The text a phone shows for one alert, in that phone's language. Unknown kinds keep the server's text. */
export function pushMessage(n: PushIn, lang: string): PushOut {
  const l = lang === "en" ? "en" : "he";
  const known = (l === "en" ? en : he).notes[n.kind];
  return {
    title: n.game_name || "SOAKED",
    body: typeof known === "string" ? known : n.body,
    url: n.game_id ? `/g/${n.game_id}` : "/games",
    tag: `${n.game_id ?? "soaked"}-${n.kind}`,
    lang: l,
    dir: l === "he" ? "rtl" : "ltr",
  };
}
