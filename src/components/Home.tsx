"use client";
import Link from "next/link";
import { Crosshair, Drop, Gavel, Siren, ShieldCheck } from "@phosphor-icons/react";
import { useT } from "@/i18n";
import { LangToggle } from "@/i18n/ui";

export default function Home({ authReady }: { authReady: boolean }) {
  const t = useT().home;
  return (
    <main className="mx-auto max-w-[1100px] px-5 pb-20">
      <nav className="flex h-16 items-center justify-between">
        <span className="display text-2xl text-accent">Soaked</span>
        <span className="flex items-center gap-1">
        <LangToggle />
        {authReady
          ? <Link href="/login" className="btn btn-ghost min-h-[40px] px-4 text-sm">{t.signIn}</Link>
          : <Link href="/demo" className="text-sm font-semibold text-muted hover:text-text">{t.demo}</Link>}
        </span>
      </nav>

      <section className="grid items-center gap-10 pt-8 md:grid-cols-[1.1fr_.9fr] md:pt-16">
        <div>
          <h1 className="display text-[clamp(3.5rem,13vw,7.5rem)]">{t.h1a}<br /><span className="text-accent">{t.h1b}</span></h1>
          <p className="mt-5 max-w-[38ch] text-lg text-muted">{t.lead}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/demo" className="btn btn-primary">{t.playDemo}</Link>
            {authReady && <Link href="/login" className="btn btn-ghost">{t.startReal}</Link>}
          </div>
        </div>

        {/* a real component preview, not a screenshot */}
        <div aria-hidden className="card relative mx-auto w-full max-w-[360px] rotate-[2deg] rtl:-rotate-[2deg] overflow-hidden p-6 shadow-[0_30px_80px_-30px_rgba(200,245,59,.35)]">
          <p className="text-sm font-semibold text-muted">{t.yourTarget}</p>
          <p className="display mt-3 text-5xl">{t.previewName}</p>
          <div className="mt-5 flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-full bg-[linear-gradient(135deg,hsl(32_70%_58%),hsl(72_65%_40%))] font-bold text-ink">{t.previewInitials}</span>
            <span className="text-sm text-muted">{t.huntStarts}</span>
          </div>
          <p className="btn btn-primary mt-8 w-full"><Drop size={18} weight="fill" /> {t.iSoaked}</p>
        </div>
      </section>

      <section className="mt-24 grid gap-4 md:grid-cols-[1.3fr_1fr]" aria-label={t.howAria}>
        <div className="card p-7 md:row-span-2">
          <Crosshair size={28} className="text-accent" aria-hidden />
          <h2 className="display mt-4 text-4xl">{t.loopTitle}</h2>
          <p className="mt-3 max-w-[48ch] text-muted">{t.loopBody}</p>
        </div>
        <div className="card p-7">
          <Gavel size={26} className="text-accent" aria-hidden />
          <h2 className="mt-3 text-xl font-bold">{t.proofTitle}</h2>
          <p className="mt-2 text-sm text-muted">{t.proofBody}</p>
        </div>
        <div className="card p-7">
          <Siren size={26} className="text-purge" aria-hidden />
          <h2 className="mt-3 text-xl font-bold">{t.purgeTitle}</h2>
          <p className="mt-2 text-sm text-muted">{t.purgeBody}</p>
        </div>
      </section>

      <section className="mt-16 flex flex-col gap-4 border-t border-line pt-10 md:flex-row md:items-start">
        <ShieldCheck size={28} className="shrink-0 text-safe" aria-hidden />
        <p className="max-w-[60ch] text-muted">{t.privacy}</p>
      </section>
    </main>
  );
}
