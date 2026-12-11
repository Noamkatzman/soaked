"use client";
import { useState } from "react";
import { Camera, CheckCircle, Drop, Eye, Gavel, Hourglass, Prohibit, Trophy, XCircle } from "@phosphor-icons/react";
import { useGame } from "@/game/context";
import { me, player, purgeOn, team, type ClaimV } from "@/game/types";
import { prepareMedia, type PreparedMedia } from "@/lib/media";
import { Avatar, Empty, Sheet, StatusPill, ago } from "@/components/ui";

export function TargetTab() {
  const { v, a } = useGame();
  const target = v.myTarget;
  const meAlive = me(v).alive;
  const revealed = !!target && v.revealed;
  const [claimOpen, setClaimOpen] = useState(false);
  const safe = v.safeNow;
  const incoming = v.claims.filter((c) => c.victimId === v.meId && c.status === "pending");
  const mine = v.claims.filter((c) => c.attackerId === v.meId).slice(0, 6);
  const otherBounty = v.bounties.some((b) => b !== me(v).teamId);

  if (v.status === "ended") {
    const w = v.winnerTeamId ? team(v, v.winnerTeamId) : null;
    return (
      <div className="rise card overflow-hidden">
        <div className="bg-accent px-6 py-10 text-accent-ink">
          <Trophy size={40} weight="fill" aria-hidden />
          <p className="display mt-4 text-6xl">{w?.name ?? "Game over"}</p>
          <p className="mt-2 font-semibold">Last {v.teamSize > 1 ? "team" : "one"} standing.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {incoming.map((c) => <IncomingClaim key={c.id} c={c} />)}

      {!meAlive ? (
        <Empty title="You got soaked" body="You're out of the hunt. The feed, chat and radar still work, so stick around for the finale." />
      ) : (
        <section aria-labelledby="target-h" className="flip">
          <h2 id="target-h" className="sr-only">Your target</h2>
          <div className={`flip-inner ${revealed ? "is-flipped" : ""}`}>
            <button
              type="button"
              onClick={() => a.reveal()}
              className="flip-face card relative block min-h-[300px] w-full overflow-hidden p-6 text-left"
              aria-label="Reveal your target"
              tabIndex={revealed ? -1 : 0}
              disabled={!target}
            >
              <div aria-hidden className="absolute inset-0 opacity-[.07]" style={{ backgroundImage: "repeating-linear-gradient(45deg, var(--accent) 0 2px, transparent 2px 18px)" }} />
              <p className="relative text-sm font-semibold text-muted">Your target</p>
              <p className="display relative mt-16 text-6xl text-accent">{target ? <>Tap to<br />reveal</> : <>Loading<br />target</>}</p>
              <p className="relative mt-4 flex items-center gap-2 text-sm text-muted"><Eye size={16} aria-hidden /> Check nobody&apos;s looking at your screen.</p>
            </button>
            <div className="flip-face flip-back card overflow-hidden" aria-hidden={!revealed}>
              {/* only rendered after the tap, so the name isn't in the page before reveal */}
              {target && revealed && (
                <div className="flex h-full flex-col p-6">
                  <p className="text-sm font-semibold text-muted">{v.teamSize > 1 ? "Your target team" : "Your target"}</p>
                  <p className="display mt-3 text-5xl leading-none">{target.team.name}</p>
                  <ul className="mt-5 space-y-3">
                    {target.players.map((p) => (
                      <li key={p.id} className="flex items-center gap-3">
                        <Avatar name={p.name} hue={p.hue} size={44} />
                        <span className="font-semibold">{p.name}</span>
                        <span className="ml-auto"><StatusPill status={p.status} /></span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-auto pt-6">
                    <button type="button" className="btn btn-primary w-full" onClick={() => setClaimOpen(true)} disabled={!!safe}>
                      <Drop size={18} weight="fill" aria-hidden /> I soaked them
                    </button>
                    {safe && <p className="mt-2 text-center text-xs text-safe">Safe hours: {safe.label}. Claims open again after.</p>}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {meAlive && (purgeOn(v) || otherBounty) && (
        <button type="button" className="btn btn-ghost w-full" onClick={() => setClaimOpen(true)} disabled={!!safe}>
          <Drop size={18} aria-hidden /> Claim a {purgeOn(v) ? "purge" : "bounty"} splash
        </button>
      )}

      <Rules />

      {mine.length > 0 && (
        <section aria-labelledby="claims-h">
          <h2 id="claims-h" className="mb-3 text-sm font-semibold text-muted">Your claims</h2>
          <ul className="card divide-y divide-line">
            {mine.map((c) => {
              const victim = player(v, c.victimId);
              const st = {
                pending: ["Waiting on them", Hourglass, "text-muted"],
                disputed: ["Disputed, mod reviewing", Gavel, "text-bounty"],
                approved: ["Confirmed", CheckCircle, "text-accent"],
                rejected: ["Rejected", XCircle, "text-purge"],
              }[c.status] as [string, typeof Gavel, string];
              const Icon = st[1];
              return (
                <li key={c.id} className="flex items-center gap-3 px-4 py-3">
                  <Avatar name={victim?.name ?? "?"} hue={victim?.hue ?? 0} size={32} out={c.status === "approved"} />
                  <div className="min-w-0">
                    <p className="truncate font-medium">{victim?.name}</p>
                    <p className="text-xs text-muted">{ago(c.createdAt, v.now)}</p>
                  </div>
                  <span className={`ml-auto flex items-center gap-1 text-xs font-semibold ${st[2]}`}><Icon size={15} aria-hidden />{st[0]}</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <ClaimSheet open={claimOpen} onClose={() => setClaimOpen(false)} />
    </div>
  );
}

function Rules() {
  const { v } = useGame();
  if (!v.safeHours.length && !v.safeItems.length) return null;
  return (
    <section aria-labelledby="rules-h" className="card p-5">
      <h2 id="rules-h" className="font-semibold">You&apos;re safe when</h2>
      <ul className="mt-3 space-y-2 text-sm text-muted">
        {v.safeHours.map((r) => (
          <li key={r.label + r.start}>
            <span className="text-text">{r.label}</span>, {r.days.map((d) => "SMTWTFS"[d]).join(" ")} {fmtH(r.start)} to {fmtH(r.end)}
          </li>
        ))}
        {v.safeItems.map((i) => <li key={i}><span className="text-text">{i}</span></li>)}
      </ul>
      <p className="mt-4 text-xs text-muted">Purges switch every rule off. {v.bountyHours}h without a splash puts a bounty on your team.</p>
    </section>
  );
}
const fmtH = (h: number) => `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, "0")}`;

function IncomingClaim({ c }: { c: ClaimV }) {
  const { v, a } = useGame();
  const attacker = player(v, c.attackerId);
  const [disputing, setDisputing] = useState(false);
  const [reason, setReason] = useState("");
  const [err, setErr] = useState<string | null>(null);
  return (
    <section role="alert" className="rise card border-purge/60 p-5">
      <div className="flex items-center gap-3">
        <Avatar name={attacker?.name ?? "?"} hue={attacker?.hue ?? 0} size={44} />
        <div>
          <p className="font-semibold">{attacker?.name} says they soaked you</p>
          <p className="text-xs text-muted">{ago(c.occurredAt, v.now)}{c.reason !== "target" && `, ${c.reason} splash`}</p>
        </div>
      </div>
      {c.mediaUrl && (c.mediaType === "video"
        ? <video src={c.mediaUrl} controls playsInline className="mt-3 aspect-video w-full rounded-xl bg-panel-2 object-cover" aria-label="Their proof clip" />
        // eslint-disable-next-line @next/next/no-img-element
        : <img src={c.mediaUrl} alt="Their proof photo" className="mt-3 aspect-video w-full rounded-xl object-cover" />)}
      {c.caption && <p className="mt-3 text-sm">&ldquo;{c.caption}&rdquo;</p>}
      {!disputing ? (
        <div className="mt-4 grid grid-cols-2 gap-3">
          <button type="button" className="btn btn-ghost" onClick={() => setDisputing(true)}><Prohibit size={18} aria-hidden />Dispute</button>
          <button type="button" className="btn btn-danger" onClick={async () => setErr(await a.respond(c.id, true))}>Yeah, I&apos;m out</button>
        </div>
      ) : (
        <form className="mt-4 space-y-3" onSubmit={async (e) => { e.preventDefault(); setErr(await a.respond(c.id, false, reason)); }}>
          <label className="block text-sm font-semibold" htmlFor={`why-${c.id}`}>Why doesn&apos;t it count?</label>
          <textarea id={`why-${c.id}`} className="field" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="I had my goggles on" maxLength={500} />
          <div className="grid grid-cols-2 gap-3">
            <button type="button" className="btn btn-ghost" onClick={() => setDisputing(false)}>Back</button>
            <button type="submit" className="btn btn-primary">Send to mods</button>
          </div>
        </form>
      )}
      {err && <p className="mt-2 text-sm text-purge" role="status">{err}</p>}
    </section>
  );
}

function ClaimSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { v, a } = useGame();
  const legal = v.legalVictims;
  const [victim, setVictim] = useState<string | null>(null);
  const [media, setMedia] = useState<PreparedMedia | null>(null);
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const chosen = victim && legal.some((l) => l.p.id === victim) ? victim : legal[0]?.p.id ?? null;

  async function onFile(f?: File) {
    if (!f) return;
    setErr(null);
    setBusy("Shrinking your file...");
    try { setMedia(await prepareMedia(f)); } catch (e) { setErr((e as Error).message); } finally { setBusy(null); }
  }
  async function submit() {
    if (!chosen) return;
    if (!media) { setErr("Add the photo or clip first. No proof, no splash."); return; }
    setBusy("Sending...");
    const e = await a.submitClaim(chosen, media, caption);
    setBusy(null);
    if (e) { setErr(e); return; }
    setMedia(null); setCaption(""); setVictim(null); onClose();
  }

  return (
    <Sheet open={open} onClose={onClose} title="Claim a splash">
      {legal.length === 0 ? (
        <p className="text-sm text-muted">Nobody is open to you right now. Your target may already have a claim waiting.</p>
      ) : (
        <div className="space-y-5">
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">Who did you get?</legend>
            <div className="space-y-2">
              {legal.map(({ p, why }) => (
                <label key={p.id} className={`flex min-h-[52px] cursor-pointer items-center gap-3 rounded-xl border px-3 ${chosen === p.id ? "border-accent bg-accent/10" : "border-line"}`}>
                  <input type="radio" name="victim" className="sr-only" checked={chosen === p.id} onChange={() => setVictim(p.id)} />
                  <Avatar name={p.name} hue={p.hue} size={34} />
                  <span className="font-medium">{p.name}</span>
                  <span className="ml-auto text-xs text-muted">{why === "target" ? "your target" : why}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div>
            <p className="mb-2 text-sm font-semibold">Proof</p>
            <input type="file" accept="image/*,video/*" capture="environment" className="sr-only" id="proof" onChange={(e) => onFile(e.target.files?.[0])} />
            <label htmlFor="proof" className="flex aspect-video cursor-pointer items-center justify-center overflow-hidden rounded-2xl border border-dashed border-line bg-panel-2 text-sm text-muted">
              {media ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={media.thumb} alt="Your proof preview" className="h-full w-full object-cover" />
              ) : busy ? busy : (
                <span className="flex flex-col items-center gap-2"><Camera size={28} aria-hidden />Photo or clip, 30s max</span>
              )}
            </label>
          </div>

          <div>
            <label htmlFor="cap" className="mb-2 block text-sm font-semibold">Caption <span className="font-normal text-muted">(optional)</span></label>
            <input id="cap" className="field" value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={120} placeholder="mailbox ambush" />
          </div>
          <p className="text-xs text-muted">Time stamp: now. They get to confirm or dispute it. Disputes go to the mods.</p>
          {err && <p className="text-sm text-purge" role="alert">{err}</p>}
          <button type="button" className="btn btn-primary w-full" onClick={submit} disabled={!!busy}>{busy === "Sending..." ? busy : "Send claim"}</button>
        </div>
      )}
    </Sheet>
  );
}
