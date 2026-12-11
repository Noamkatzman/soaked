"use client";
import Link from "next/link";
import { useState } from "react";
import { EnvelopeSimple } from "@phosphor-icons/react";
import { sb } from "@/lib/supabase";

export default function Login() {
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
    if (error) setErr(error.message.includes("rate") ? "Too many tries. Wait a minute and try again." : error.message);
    else setSent(true);
  }

  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-[480px] flex-col px-5 pb-10 pt-8">
      <Link href="/" className="display text-2xl text-accent">Soaked</Link>
      {sent ? (
        <section className="mt-16" aria-live="polite">
          <EnvelopeSimple size={40} className="text-accent" aria-hidden />
          <h1 className="display mt-4 text-5xl">Check your email</h1>
          <p className="mt-3 text-muted">We sent a sign-in link to <b className="text-text">{email}</b>. Open it on this phone.</p>
          <button type="button" className="btn btn-ghost mt-8" onClick={() => setSent(false)}>Use a different email</button>
        </section>
      ) : (
        <>
          <h1 className="display mt-10 text-6xl">Sign in</h1>
          <p className="mt-3 text-muted">No password. We email you a link.</p>
          <form className="mt-8 space-y-5" onSubmit={submit}>
            <div>
              <label htmlFor="em" className="mb-2 block text-sm font-semibold">Email</label>
              <input id="em" type="email" required className="field" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" />
            </div>
            <div>
              <label htmlFor="nm" className="mb-2 block text-sm font-semibold">Name <span className="font-normal text-muted">(first time only)</span></label>
              <input id="nm" className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="What your grade calls you" autoComplete="nickname" />
            </div>
            {err && <p className="text-sm text-purge" role="alert">{err}</p>}
            <button className="btn btn-primary w-full" disabled={busy}>{busy ? "Sending..." : "Email me a link"}</button>
          </form>
          <p className="mt-8 text-sm text-muted">Just looking? <Link href="/demo" className="text-accent underline">Play the demo</Link>.</p>
        </>
      )}
    </main>
  );
}
