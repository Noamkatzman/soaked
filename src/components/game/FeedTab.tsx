"use client";
import { useState } from "react";
import { ChatCircle, Drop, EyeSlash, Fire, Flag, Ghost, Skull, Smiley, Share } from "@phosphor-icons/react";
import { useGame } from "@/game/context";
import { EMOJIS, player, type Emoji, type PlayerV, type PostV } from "@/game/types";
import { Avatar, Empty, ago } from "@/components/ui";

const REACT: Record<Emoji, { Icon: typeof Fire; label: string }> = {
  splash: { Icon: Drop, label: "Splash" },
  fire: { Icon: Fire, label: "Fire" },
  skull: { Icon: Skull, label: "Dead" },
  laugh: { Icon: Smiley, label: "Funny" },
  cap: { Icon: Ghost, label: "Cap" },
};

export function FeedTab() {
  const { v } = useGame();
  const posts = v.posts.filter((p) => !p.hidden || v.isStaff);
  if (!posts.length) return <Empty title="No splashes yet" body="Confirmed splashes land here with their proof. First one sets the tone." />;
  return (
    <ol className="space-y-6" aria-label="Splash feed">
      {posts.map((p) => <Post key={p.claimId} post={p} />)}
    </ol>
  );
}

function Post({ post }: { post: PostV }) {
  const { v, a } = useGame();
  const c = v.claims.find((x) => x.id === post.claimId);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [shared, setShared] = useState(false);
  const [reported, setReported] = useState(false);
  if (!c) return null;
  const att = player(v, c.attackerId);
  const vic = player(v, c.victimId);
  if (!att || !vic) return null;

  async function share() {
    const msg = `${att!.name} soaked ${vic!.name} in ${v.gameName}`;
    try {
      if (navigator.share) await navigator.share({ title: "SOAKED", text: msg });
      else { await navigator.clipboard.writeText(msg); setShared(true); }
    } catch { /* share sheet dismissed */ }
  }

  return (
    <li className={`rise card overflow-hidden ${post.hidden ? "opacity-50" : ""}`}>
      <div className="flex items-center gap-3 px-4 py-3">
        <Avatar name={att.name} hue={att.hue} size={36} />
        <p className="min-w-0 text-sm leading-tight">
          <span className="font-semibold">{att.name}</span> soaked <span className="font-semibold">{vic.name}</span>
          <span className="block text-xs text-muted">{ago(c.occurredAt, v.now)}{c.reason !== "target" && `, ${c.reason} splash`}</span>
        </p>
      </div>

      <div className="relative aspect-[4/5] bg-panel-2">
        {c.mediaUrl && c.mediaType === "video" ? (
          <video src={c.mediaUrl} controls playsInline preload="metadata" className="h-full w-full object-cover" aria-label={`Proof clip: ${att.name} soaks ${vic.name}`} />
        ) : c.mediaUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={c.mediaUrl} alt={`Proof photo: ${att.name} soaks ${vic.name}`} className="h-full w-full object-cover" loading="lazy" />
        ) : (
          <NoClip attacker={att} victim={vic} demo={v.kind === "demo"} />
        )}
      </div>

      {c.caption && <p className="px-4 pt-3 text-sm">{c.caption}</p>}

      <div className="flex flex-wrap items-center gap-1.5 px-3 py-3">
        {EMOJIS.map((e) => {
          const { Icon, label } = REACT[e];
          const n = post.reactions[e].length;
          const on = post.reactions[e].includes(v.meId);
          return (
            <button key={e} type="button" onClick={() => a.react(c.id, e)} aria-pressed={on} aria-label={`${label}, ${n}`}
              className={`flex min-h-[40px] items-center gap-1 rounded-full px-3 text-sm font-semibold transition ${on ? "bg-accent text-accent-ink" : "bg-panel-2 text-muted hover:text-text"}`}>
              <Icon size={17} weight={on ? "fill" : "regular"} aria-hidden />{n > 0 && n}
            </button>
          );
        })}
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open}
          className="ml-auto flex min-h-[40px] items-center gap-1 rounded-full px-3 text-sm text-muted hover:text-text">
          <ChatCircle size={18} aria-hidden />{post.comments.length}<span className="sr-only"> comments</span>
        </button>
        <button type="button" onClick={share} className="grid size-10 place-items-center rounded-full text-muted hover:text-text" aria-label="Share">
          <Share size={18} aria-hidden />
        </button>
      </div>
      {shared && <p className="px-4 pb-2 text-xs text-accent" role="status">Copied to clipboard.</p>}

      {open && (
        <div className="border-t border-line px-4 py-3">
          <ul className="space-y-2 text-sm">
            {post.comments.map((k) => (
              <li key={k.id}><span className="font-semibold">{player(v, k.playerId)?.name}</span> {k.body}</li>
            ))}
          </ul>
          <form className="mt-3 flex gap-2" onSubmit={async (e) => { e.preventDefault(); await a.comment(c.id, text); setText(""); }}>
            <label htmlFor={`c-${c.id}`} className="sr-only">Comment</label>
            <input id={`c-${c.id}`} className="field" value={text} onChange={(e) => setText(e.target.value)} maxLength={300} placeholder="Say something" enterKeyHint="send" />
            <button className="btn btn-primary" disabled={!text.trim()}>Post</button>
          </form>
          <div className="mt-3 flex gap-4 text-xs text-muted">
            <button type="button" className="flex min-h-[36px] items-center gap-1 hover:text-text" disabled={reported}
              onClick={async () => { await a.report(c.id, "Reported from feed"); setReported(true); }}>
              <Flag size={14} aria-hidden /> {reported ? "Reported to mods" : "Report"}
            </button>
            {v.isStaff && (
              <button type="button" className="flex min-h-[36px] items-center gap-1 hover:text-text" onClick={() => a.hidePost(c.id)}>
                <EyeSlash size={14} aria-hidden /> {post.hidden ? "Unhide" : "Hide from feed"}
              </button>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

/** Shown when a splash has no footage (demo bots). */
function NoClip({ attacker, victim, demo }: { attacker: PlayerV; victim: PlayerV; demo: boolean }) {
  return (
    <div className="absolute inset-0 overflow-hidden" role="img" aria-label={`${attacker.name} soaks ${victim.name}, no footage`}
      style={{ background: `radial-gradient(120% 80% at 30% 20%, hsl(${attacker.hue} 60% 30%), #0b0f13 70%)` }}>
      <div aria-hidden className="absolute inset-0 opacity-20" style={{ backgroundImage: "radial-gradient(circle at 1px 1px, #fff 1px, transparent 0)", backgroundSize: "14px 14px" }} />
      <div className="absolute inset-x-0 bottom-0 p-5">
        <p className="display text-7xl text-accent">Soaked</p>
        <p className="mt-1 text-sm text-muted">{demo ? "Demo bot clip. Real games show the uploaded proof here." : "Proof is loading or was removed."}</p>
      </div>
    </div>
  );
}
