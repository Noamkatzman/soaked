"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { Crosshair, Drop, Skull, Trophy, Umbrella, X } from "@phosphor-icons/react";
import { t as tr, useT } from "@/i18n";

export function Avatar({ name, hue, size = 40, out = false }: { name: string; hue: number; size?: number; out?: boolean }) {
  const initials = name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  return (
    <span
      aria-hidden
      className={`inline-grid shrink-0 place-items-center rounded-full font-bold ${out ? "grayscale opacity-50" : ""}`}
      style={{
        width: size, height: size, fontSize: size * 0.38,
        background: `linear-gradient(135deg, hsl(${hue} 70% 58%), hsl(${(hue + 40) % 360} 65% 40%))`,
        color: "#0b0f13",
      }}
    >
      {initials}
    </span>
  );
}

export type Status = "alive" | "out" | "bounty" | "safe" | "winner";
const STATUS: Record<Status, { cls: string; Icon: typeof Drop }> = {
  alive: { cls: "bg-accent/15 text-accent", Icon: Drop },
  out: { cls: "bg-white/5 text-muted", Icon: Skull },
  bounty: { cls: "bg-bounty/15 text-bounty", Icon: Crosshair },
  safe: { cls: "bg-safe/15 text-safe", Icon: Umbrella },
  winner: { cls: "bg-accent text-accent-ink", Icon: Trophy },
};

export function StatusPill({ status }: { status: Status }) {
  const { cls, Icon } = STATUS[status];
  const label = useT().status[status];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${cls}`}>
      <Icon size={13} weight="bold" aria-hidden />
      {label}
    </span>
  );
}

/** Bottom sheet built on <dialog>: focus trap, Esc to close, backdrop click to close. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-label={title}
      onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
    >
      <div className="flex items-center justify-between border-b border-line px-5 py-4">
        <h2 className="display text-2xl">{title}</h2>
        <button type="button" onClick={onClose} className="grid size-11 place-items-center rounded-full hover:bg-white/5" aria-label={t.close}>
          <X size={20} />
        </button>
      </div>
      <div className="overflow-y-auto px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4" style={{ maxHeight: "calc(92dvh - 70px)" }}>
        {children}
      </div>
    </dialog>
  );
}

export function Empty({ title, body, children }: { title: string; body: string; children?: ReactNode }) {
  return (
    <div className="card px-6 py-10 text-center">
      <p className="display text-2xl">{title}</p>
      <p className="mx-auto mt-2 max-w-[32ch] text-sm text-muted">{body}</p>
      {children && <div className="mt-5">{children}</div>}
    </div>
  );
}

export function clock(ms: number) {
  return new Date(ms).toLocaleString(tr().locale, { weekday: "short", hour: "numeric", minute: "2-digit" });
}
export function ago(from: number, now: number) {
  const m = Math.max(0, Math.round((now - from) / 60_000));
  const t = tr().time;
  if (m < 1) return t.justNow;
  if (m < 60) return t.minAgo(m);
  const h = Math.round(m / 60);
  return h < 24 ? t.hAgo(h) : t.dAgo(Math.round(h / 24));
}
