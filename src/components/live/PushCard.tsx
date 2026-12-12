"use client";
import { useEffect, useState } from "react";
import { Bell, BellSlash, DeviceMobile } from "@phosphor-icons/react";
import { useLang, useT } from "@/i18n";
import { disablePush, enablePush, pushState, syncPushLang, type PushState } from "@/lib/push";

/** Turn phone alerts on or off. Explains the home-screen step on iPhone. */
export function PushCard({ compact = false }: { compact?: boolean }) {
  const t = useT().push;
  const lang = useLang();
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => { pushState().then(setState).catch(() => setState("unsupported")); }, []);
  useEffect(() => { if (state === "on") syncPushLang(lang); }, [state, lang]);

  if (!state || state === "unsupported") return null;
  if (compact && state === "on") return null;

  const box = "rounded-2xl border border-line bg-panel p-4";
  if (state === "needs-install") {
    return (
      <section className={box} aria-labelledby="push-h">
        <h2 id="push-h" className="flex items-center gap-2 font-semibold"><DeviceMobile size={18} aria-hidden />{t.iosTitle}</h2>
        <p className="mt-1 text-sm text-muted">{t.iosBody}</p>
      </section>
    );
  }
  if (state === "on") {
    return (
      <section className={`${box} flex items-center gap-3`}>
        <Bell size={18} weight="fill" className="text-accent" aria-hidden />
        <p className="flex-1 text-sm">{t.on}</p>
        <button type="button" className="min-h-[40px] text-sm font-semibold text-muted hover:text-text" disabled={busy}
          onClick={async () => { setBusy(true); await disablePush().catch(() => {}); setState(await pushState()); setBusy(false); }}>
          {t.turnOff}
        </button>
      </section>
    );
  }
  return (
    <section className={box} aria-labelledby="push-h">
      <h2 id="push-h" className="flex items-center gap-2 font-semibold">
        {state === "denied" ? <BellSlash size={18} aria-hidden /> : <Bell size={18} aria-hidden />}{t.title}
      </h2>
      <p className="mt-1 text-sm text-muted">{state === "denied" ? t.denied : t.body}</p>
      {state === "off" && (
        <button type="button" className="btn btn-primary mt-3 w-full" disabled={busy}
          onClick={async () => {
            setBusy(true); setErr(null);
            try { setState(await enablePush(lang)); } catch { setErr(t.failed); }
            setBusy(false);
          }}>
          {busy ? t.turningOn : t.turnOn}
        </button>
      )}
      {err && <p className="mt-2 text-sm text-purge" role="alert">{err}</p>}
    </section>
  );
}
