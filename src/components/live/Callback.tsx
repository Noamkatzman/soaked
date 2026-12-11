"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { sb } from "@/lib/supabase";
import { useT } from "@/i18n";

/** The magic link lands here. The browser client swaps the ?code= for a session, then we move on. */
export default function Callback() {
  const t = useT().callback;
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
  if (!failed) return <p className="px-5 pt-16 text-center text-muted" role="status">{t.signingIn}</p>;
  return (
    <main className="mx-auto max-w-[480px] px-5 pt-16">
      <h1 className="display text-5xl">{t.expiredTitle}</h1>
      <p className="mt-3 text-muted">{t.expiredBody}</p>
      <Link href="/login" className="btn btn-primary mt-8">{t.newLink}</Link>
    </main>
  );
}
