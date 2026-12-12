"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CaretRight, SignOut } from "@phosphor-icons/react";
import { sb } from "@/lib/supabase";
import { useT } from "@/i18n";
import { LangToggle } from "@/i18n/ui";
import { PushCard } from "./PushCard";
import { friendlyError } from "@/game/types";
import { useUser } from "./useUser";

type G = { id: string; name: string; code: string; status: string; mode: string };

export default function Games() {
  const user = useUser();
  const router = useRouter();
  const T = useT();
  const t = T.games;
  const [games, setGames] = useState<G[] | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [mode, setMode] = useState<"solo" | "duo" | "squad">("solo");
  const [size, setSize] = useState(3);
  const [teamName, setTeamName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    sb().from("games").select("id, name, code, status, mode").order("created_at", { ascending: false })
      .then(({ data, error }) => { if (error) setErr(friendlyError(error.message)); setGames((data as G[]) ?? []); });
  }, [user]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(null);
    const { data, error } = await sb().rpc("create_game", {
      p_name: name.trim() || t.defaultGameName, p_mode: mode, p_team_size: mode === "squad" ? size : null,
      p_timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, p_team_name: teamName.trim() || null,
    });
    setBusy(false);
    if (error) return setErr(friendlyError(error.message));
    router.push(`/g/${(Array.isArray(data) ? data[0] : data).id}`);
  }

  if (!user) return null;
  return (
    <main className="mx-auto min-h-[100dvh] max-w-[480px] px-5 pb-12 pt-8">
      <header className="flex items-center">
        <Link href="/" className="display text-2xl text-accent">Soaked</Link>
        <LangToggle className="ms-auto" />
        <button type="button" className="flex min-h-[40px] items-center gap-1 text-sm text-muted hover:text-text"
          onClick={async () => { await sb().auth.signOut(); router.push("/"); }}>
          <SignOut size={16} aria-hidden className="rtl:-scale-x-100" />{t.signOut}
        </button>
      </header>

      <h1 className="display mt-8 text-5xl">{t.title}</h1>
      <div className="mt-4"><PushCard compact /></div>
      {err && <p className="mt-4 rounded-xl bg-purge/15 p-3 text-sm text-purge" role="alert">{err}</p>}
      {games === null ? <div className="mt-6 h-20 animate-pulse rounded-2xl bg-panel" aria-busy="true" /> : games.length === 0 ? (
        <p className="mt-4 text-muted">{t.empty}</p>
      ) : (
        <ul className="card mt-6 divide-y divide-line">
          {games.map((g) => (
            <li key={g.id}>
              <Link href={`/g/${g.id}`} className="flex min-h-[60px] items-center gap-3 px-4 py-3 hover:bg-panel-2">
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{g.name}</span>
                  <span className="font-mono text-xs text-muted">{g.code} · {T.modeName[g.mode as "solo"]}</span>
                </span>
                <span className={`ms-auto rounded-full px-2.5 py-1 text-xs font-semibold ${g.status === "active" ? "bg-accent text-accent-ink" : "bg-panel-2 text-muted"}`}>{t.status[g.status]}</span>
                <CaretRight size={16} className="text-muted rtl:rotate-180" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}

      <section aria-labelledby="join-h" className="mt-10">
        <h2 id="join-h" className="font-semibold">{t.joinTitle}</h2>
        <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (code.trim()) router.push(`/join/${encodeURIComponent(code.trim().toUpperCase())}`); }}>
          <label htmlFor="code" className="sr-only">{t.codeLabel}</label>
          <input id="code" className="field font-mono uppercase" value={code} onChange={(e) => setCode(e.target.value)} maxLength={8} placeholder={t.codePh} autoComplete="off" autoCapitalize="characters" dir="ltr" />
          <button className="btn btn-primary" disabled={!code.trim()}>{t.join}</button>
        </form>
      </section>

      <section aria-labelledby="new-h" className="card mt-10 p-5">
        <h2 id="new-h" className="font-semibold">{t.newTitle}</h2>
        <p className="mt-1 text-sm text-muted">{t.newSub}</p>
        <form className="mt-5 space-y-5" onSubmit={create}>
          <div>
            <label htmlFor="gn" className="mb-2 block text-sm font-semibold">{t.gameName}</label>
            <input id="gn" className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder={t.gameNamePh} />
          </div>
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">{t.mode}</legend>
            <div className="grid grid-cols-3 gap-2">
              {(["solo", "duo", "squad"] as const).map((val) => (
                <label key={val} className={`flex min-h-[52px] cursor-pointer items-center justify-center rounded-xl border px-2 text-sm font-semibold ${mode === val ? "border-accent bg-accent/10 text-accent" : "border-line text-muted"}`}>
                  <input type="radio" name="mode" className="sr-only" checked={mode === val} onChange={() => setMode(val)} />{T.modeName[val]}
                </label>
              ))}
            </div>
          </fieldset>
          {mode === "squad" && (
            <div>
              <label htmlFor="sz" className="mb-2 block text-sm font-semibold">{t.squadSize}</label>
              <select id="sz" className="field" value={size} onChange={(e) => setSize(+e.target.value)}>
                {[3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
          )}
          {mode !== "solo" && (
            <div>
              <label htmlFor="tn" className="mb-2 block text-sm font-semibold">{t.teamName}</label>
              <input id="tn" className="field" value={teamName} onChange={(e) => setTeamName(e.target.value)} maxLength={40} placeholder={t.teamNamePh} />
            </div>
          )}
          <button className="btn btn-primary w-full" disabled={busy}>{busy ? t.creating : t.create}</button>
        </form>
      </section>
    </main>
  );
}
