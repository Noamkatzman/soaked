import Link from "next/link";
import { Crosshair, Drop, Gavel, Siren, ShieldCheck } from "@phosphor-icons/react/dist/ssr";

const authReady = !!process.env.NEXT_PUBLIC_SUPABASE_URL && !!process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export default function Home() {
  return (
    <main className="mx-auto max-w-[1100px] px-5 pb-20">
      <nav className="flex h-16 items-center justify-between">
        <span className="display text-2xl text-accent">Soaked</span>
        {authReady
          ? <Link href="/login" className="btn btn-ghost min-h-[40px] px-4 text-sm">Sign in</Link>
          : <Link href="/demo" className="text-sm font-semibold text-muted hover:text-text">Demo</Link>}
      </nav>

      <section className="grid items-center gap-10 pt-8 md:grid-cols-[1.1fr_.9fr] md:pt-16">
        <div>
          <h1 className="display text-[clamp(3.5rem,13vw,7.5rem)]">Water tag<br /><span className="text-accent">for your grade</span></h1>
          <p className="mt-5 max-w-[38ch] text-lg text-muted">Secret targets, proof clips, purges and bounties. You run the game, the app keeps it fair.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/demo" className="btn btn-primary">Play the demo</Link>
            {authReady && <Link href="/login" className="btn btn-ghost">Start a real game</Link>}
          </div>
        </div>

        {/* a real component preview, not a screenshot */}
        <div aria-hidden className="card relative mx-auto w-full max-w-[360px] rotate-[2deg] overflow-hidden p-6 shadow-[0_30px_80px_-30px_rgba(200,245,59,.35)]">
          <p className="text-sm font-semibold text-muted">Your target</p>
          <p className="display mt-3 text-5xl">Maya Okafor</p>
          <div className="mt-5 flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-full bg-[linear-gradient(135deg,hsl(32_70%_58%),hsl(72_65%_40%))] font-bold text-ink">MO</span>
            <span className="text-sm text-muted">Hunt starts now</span>
          </div>
          <p className="btn btn-primary mt-8 w-full"><Drop size={18} weight="fill" /> I soaked them</p>
        </div>
      </section>

      <section className="mt-24 grid gap-4 md:grid-cols-[1.3fr_1fr]" aria-label="How it works">
        <div className="card p-7 md:row-span-2">
          <Crosshair size={28} className="text-accent" aria-hidden />
          <h2 className="display mt-4 text-4xl">One hidden loop</h2>
          <p className="mt-3 max-w-[48ch] text-muted">Everyone hunts exactly one person (or team). Soak them and you inherit their target. Nobody can see who is hunting them, not even by poking at the app.</p>
        </div>
        <div className="card p-7">
          <Gavel size={26} className="text-accent" aria-hidden />
          <h2 className="mt-3 text-xl font-bold">Proof or it didn&apos;t happen</h2>
          <p className="mt-2 text-sm text-muted">Upload the clip. Your target confirms or disputes it, and mods settle disputes.</p>
        </div>
        <div className="card p-7">
          <Siren size={26} className="text-purge" aria-hidden />
          <h2 className="mt-3 text-xl font-bold">Purges and bounties</h2>
          <p className="mt-2 text-sm text-muted">Purges switch off every safe rule. Hide too long and a bounty makes you open season.</p>
        </div>
      </section>

      <section className="mt-16 flex flex-col gap-4 border-t border-line pt-10 md:flex-row md:items-start">
        <ShieldCheck size={28} className="shrink-0 text-safe" aria-hidden />
        <p className="max-w-[60ch] text-muted">
          Location sharing is off by default. Turn it on and others see a blurred zone, only while the game runs.
          Exact spots only show if you pick that and you have a bounty.
        </p>
      </section>
    </main>
  );
}
