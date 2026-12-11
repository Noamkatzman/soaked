"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import { Crosshair, MapPin, ShieldCheck, Siren, UsersThree } from "@phosphor-icons/react";
import { useGame } from "@/game/context";
import { purgeOn, type LocationMode } from "@/game/types";

const RadarMap = dynamic(() => import("./RadarMap"), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-panel-2" />,
});

const MODES: { value: LocationMode; label: string; body: string }[] = [
  { value: "off", label: "Off", body: "Nobody sees you on the radar." },
  { value: "fuzzy", label: "Blurred", body: "Teammates see a ~450 m zone. Everyone does during a purge or if you have a bounty." },
  { value: "exact_on_bounty", label: "Exact during bounty", body: "Same as Blurred, but an exact dot while you have a bounty." },
];

export function RadarTab() {
  const { v, a } = useGame();
  const [err, setErr] = useState<string | null>(null);
  const loc = v.myLocation;

  function choose(mode: LocationMode) {
    setErr(null);
    if (mode === "off") { a.setLocation("off"); return; }
    if (!navigator.geolocation) {
      if (v.kind === "demo") a.setLocation(mode);
      else setErr("This browser can't share location.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => a.setLocation(mode, { lat: pos.coords.latitude, lng: pos.coords.longitude }).then(setErr),
      () => {
        if (v.kind === "demo") { setErr("Location blocked, so the demo uses a sample town."); a.setLocation(mode); }
        else setErr("Location is blocked. Allow it in your browser settings to show up on the radar.");
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 120_000 },
    );
  }

  return (
    <div className="space-y-4">
      <div className="relative h-[52dvh] min-h-[300px] overflow-hidden rounded-2xl border border-line">
        <RadarMap center={loc.lat != null && loc.lng != null && loc.mode !== "off" ? { lat: loc.lat, lng: loc.lng } : v.center}
          points={v.radar} me={loc.mode !== "off" && loc.lat != null && loc.lng != null ? { lat: loc.lat, lng: loc.lng } : undefined} />
        <ul className="pointer-events-none absolute left-3 top-3 z-[500] space-y-1 rounded-xl bg-ink/85 p-2.5 text-xs" aria-label="Map key">
          <li className="flex items-center gap-1.5"><UsersThree size={14} className="text-accent" aria-hidden />Your team</li>
          <li className="flex items-center gap-1.5"><Crosshair size={14} className="text-bounty" aria-hidden />Bounty</li>
          {purgeOn(v) && <li className="flex items-center gap-1.5"><Siren size={14} className="text-purge" aria-hidden />Purge: everyone</li>}
        </ul>
      </div>
      <p className="text-sm text-muted" aria-live="polite">
        {v.radar.length === 0
          ? "No pings right now. Pings appear for teammates, bounties, and everyone during a purge."
          : `${v.radar.length} ping${v.radar.length > 1 ? "s" : ""} on the radar.`}
      </p>

      <fieldset className="card p-5">
        <legend className="sr-only">Your location sharing</legend>
        <p className="flex items-center gap-2 font-semibold"><ShieldCheck size={18} className="text-accent" aria-hidden />Your location</p>
        <p className="mt-1 text-xs text-muted">Only shared while the game runs and this screen is open. Nobody ever sees who you&apos;re hunting.</p>
        <div className="mt-4 space-y-2">
          {MODES.map((m) => (
            <label key={m.value} className={`flex cursor-pointer gap-3 rounded-xl border p-3 ${loc.mode === m.value ? "border-accent bg-accent/10" : "border-line"}`}>
              <input type="radio" name="locmode" className="mt-1 accent-[var(--accent)]" checked={loc.mode === m.value} onChange={() => choose(m.value)} />
              <span>
                <span className="font-medium">{m.label}</span>
                <span className="block text-xs text-muted">{m.body}</span>
              </span>
            </label>
          ))}
        </div>
        {err && <p className="mt-3 flex items-center gap-1 text-xs text-bounty" role="status"><MapPin size={14} aria-hidden />{err}</p>}
      </fieldset>
    </div>
  );
}
