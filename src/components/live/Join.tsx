"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { sb } from "@/lib/supabase";
import { useT } from "@/i18n";
import { friendlyError } from "@/game/types";
import { useUser } from "./useUser";

/** /join/CODE (new team, or solo) and /join/CODE?team=ID (join a friend's team). */
export default function Join() {
  const user = useUser();
  const router = useRouter();
  const t = useT().join;
  const code = decodeURIComponent(location.pathname.split("/").pop() ?? "").toUpperCase();
  const team = new URLSearchParams(location.search).get("team");
  const [teamName, setTeamName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function join(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(null);
    const { data, error } = await sb().rpc("join_game", { p_code: code, p_team: team, p_team_name: teamName.trim() || null });
    setBusy(false);
    if (error) return setErr(friendlyError(error.message));
    router.push(`/g/${(Array.isArray(data) ? data[0] : data).game_id}`);
  }

  if (!user) return null;
  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-[480px] flex-col px-5 pb-10 pt-8">
      <Link href="/games" className="display text-2xl text-accent">Soaked</Link>
      <h1 className="display mt-10 text-6xl">{t.title}</h1>
      <p className="mt-3 font-mono text-2xl tracking-widest" dir="ltr">{code}</p>
      <form className="mt-8 space-y-5" onSubmit={join}>
        {team ? (
          <p className="text-muted">{t.friendTeam}</p>
        ) : (
          <div>
            <label htmlFor="tn" className="mb-2 block text-sm font-semibold">{t.teamName} <span className="font-normal text-muted">{t.teamNameHint}</span></label>
            <input id="tn" className="field" value={teamName} onChange={(e) => setTeamName(e.target.value)} maxLength={40} placeholder={t.teamNamePh} />
          </div>
        )}
        {err && <p className="text-sm text-purge" role="alert">{err}</p>}
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? t.joining : t.join}</button>
      </form>
    </main>
  );
}
