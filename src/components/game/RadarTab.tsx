"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import { Crosshair, MapPin, ShieldCheck, Siren, UsersThree } from "@phosphor-icons/react";
import { useGame } from "@/game/context";
import { purgeOn, type LocationMode } from "@/game/types";
import { useLang, useT } from "@/i18n";

const RadarMap = dynamic(() => import("./RadarMap"), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-panel-2" />,
});

const MODES: LocationMode[] = ["off", "fuzzy", "exact_on_bounty"];

export function RadarTab() {
  const { v, a } = useGame();
  const R = useT().radar;
  const lang = useLang();
  const [err, setErr] = useState<string | null>(null);
  const loc = v.myLocation;

  function choose(mode: LocationMode) {
    setErr(null);
    if (mode === "off") { a.setLocation("off"); return; }
    if (!navigator.geolocation) {
      if (v.kind === "demo") a.setLocation(mode);
      else setErr(R.cantShare);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => a.setLocation(mode, { lat: pos.coords.latitude, lng: pos.coords.longitude }).then(setErr),
      () => {
        if (v.kind === "demo") { setErr(R.blockedDemo); a.setLocation(mode); }
        else setErr(R.blockedLive);
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 120_000 },
    );
  }

  return (
    <div className="space-y-4">
      <div className="relative h-[52dvh] min-h-[300px] overflow-hidden rounded-2xl border border-line" dir="ltr">
        <RadarMap center={loc.lat != null && loc.lng != null && loc.mode !== "off" ? { lat: loc.lat, lng: loc.lng } : v.center}
          points={v.radar} me={loc.mode !== "off" && loc.lat != null && loc.lng != null ? { lat: loc.lat, lng: loc.lng } : undefined} />
        <ul className="pointer-events-none absolute start-3 top-3 z-[500] space-y-1 rounded-xl bg-ink/85 p-2.5 text-xs" aria-label={R.mapKey} dir={lang === "he" ? "rtl" : "ltr"}>
          <li className="flex items-center gap-1.5"><UsersThree size={14} className="text-accent" aria-hidden />{R.yourTeam}</li>
          <li className="flex items-center gap-1.5"><Crosshair size={14} className="text-bounty" aria-hidden />{R.bounty}</li>
          {purgeOn(v) && <li className="flex items-center gap-1.5"><Siren size={14} className="text-purge" aria-hidden />{R.purgeAll}</li>}
        </ul>
      </div>
      <p className="text-sm text-muted" aria-live="polite">
        {v.radar.length === 0
          ? R.noPings
          : R.pings(v.radar.length)}
      </p>

      <fieldset className="card p-5">
        <legend className="sr-only">{R.locLegend}</legend>
        <p className="flex items-center gap-2 font-semibold"><ShieldCheck size={18} className="text-accent" aria-hidden />{R.locTitle}</p>
        <p className="mt-1 text-xs text-muted">{R.locSub}</p>
        <div className="mt-4 space-y-2">
          {MODES.map((m) => (
            <label key={m} className={`flex cursor-pointer gap-3 rounded-xl border p-3 ${loc.mode === m ? "border-accent bg-accent/10" : "border-line"}`}>
              <input type="radio" name="locmode" className="mt-1 accent-[var(--accent)]" checked={loc.mode === m} onChange={() => choose(m)} />
              <span>
                <span className="font-medium">{R.modes[m][0]}</span>
                <span className="block text-xs text-muted">{R.modes[m][1]}</span>
              </span>
            </label>
          ))}
        </div>
        {err && <p className="mt-3 flex items-center gap-1 text-xs text-bounty" role="status"><MapPin size={14} aria-hidden />{err}</p>}
      </fieldset>
    </div>
  );
}
