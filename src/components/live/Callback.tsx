"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { sb } from "@/lib/supabase";

/** The magic link lands here. The browser client swaps the ?code= for a session, then we move on. */
export default function Callback() {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const raw = q.get("next") || "/games";
    const next = raw.startsWith("/") && !raw.startsWith("//") ? raw : "/games";
    const s = sb();
    (async () => {
      let { data } = await s.auth.getSession(); // waits for the automatic code exchange
      if (!data.session && q.get("code")) {
        await s.auth.exchangeCodeForSession(q.get("code")!);
        ({ data } = await s.auth.getSession());
      }
      if (data.session) location.replace(next);
      else setFailed(true);
    })();
  }, []);
  if (!failed) return <p className="px-5 pt-16 text-center text-muted" role="status">Signing you in...</p>;
  return (
    <main className="mx-auto max-w-[480px] px-5 pt-16">
      <h1 className="display text-5xl">Link expired</h1>
      <p className="mt-3 text-muted">Sign-in links work once and only on the browser that asked for them.</p>
      <Link href="/login" className="btn btn-primary mt-8">Send a new link</Link>
    </main>
  );
}
