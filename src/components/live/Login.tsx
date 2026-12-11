"use client";
import Link from "next/link";
import { useState } from "react";
import { EnvelopeSimple } from "@phosphor-icons/react";
import { sb } from "@/lib/supabase";
import { useT } from "@/i18n";
import { LangToggle } from "@/i18n/ui";
import { friendlyError } from "@/game/types";

export default function Login() {
  const t = useT().login;
  const next = new URLSearchParams(location.search).get("next") || "/games";
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(null);
    const { error } = await sb().auth.signInWithOtp({
      email: email.trim(),
      options: {
        emailRedirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
        data: { display_name: name.trim() || email.split("@")[0] },
      },
    });
    setBusy(false);
    if (error) setErr(error.message.includes("rate") ? t.rateLimit : friendlyError(error.message));
    else setSent(true);
  }

  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-[480px] flex-col px-5 pb-10 pt-8">
      <div className="flex items-center justify-between"><Link href="/" className="display text-2xl text-accent">Soaked</Link><LangToggle /></div>
      {sent ? (
        <section className="mt-16" aria-live="polite">
          <EnvelopeSimple size={40} className="text-accent" aria-hidden />
          <h1 className="display mt-4 text-5xl">{t.sentTitle}</h1>
          <p className="mt-3 text-muted">{t.sentBefore}<b className="text-text" dir="ltr">{email}</b>{t.sentAfter}</p>
          <button type="button" className="btn btn-ghost mt-8" onClick={() => setSent(false)}>{t.otherEmail}</button>
        </section>
      ) : (
        <>
          <h1 className="display mt-10 text-6xl">{t.title}</h1>
          <p className="mt-3 text-muted">{t.sub}</p>
          <form className="mt-8 space-y-5" onSubmit={submit}>
            <div>
              <label htmlFor="em" className="mb-2 block text-sm font-semibold">{t.email}</label>
              <input id="em" type="email" required className="field" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" dir="ltr" />
            </div>
            <div>
              <label htmlFor="nm" className="mb-2 block text-sm font-semibold">{t.name} <span className="font-normal text-muted">{t.nameHint}</span></label>
              <input id="nm" className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder={t.namePh} autoComplete="nickname" />
            </div>
            {err && <p className="text-sm text-purge" role="alert">{err}</p>}
            <button className="btn btn-primary w-full" disabled={busy}>{busy ? t.sending : t.send}</button>
          </form>
          <p className="mt-8 text-sm text-muted">{t.justLooking} <Link href="/demo" className="text-accent underline">{t.playDemo}</Link></p>
        </>
      )}
    </main>
  );
}
