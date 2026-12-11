"use client";
import { useEffect, useRef, useState } from "react";
import { Megaphone, PaperPlaneRight, PushPin } from "@phosphor-icons/react";
import { useGame } from "@/game/context";
import { me, player } from "@/game/types";
import { Avatar } from "@/components/ui";

export function ChatTab() {
  const { v, a } = useGame();
  const [room, setRoom] = useState<"all" | "team">("all");
  const [text, setText] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [announce, setAnnounce] = useState(false);
  const endRef = useRef<HTMLLIElement>(null);
  const myTeam = me(v).teamId;
  const msgs = v.chat.filter((m) => (room === "all" ? m.teamId === null : m.teamId === myTeam));
  const pinned = v.chat.filter((m) => m.pinned && m.teamId === null).slice(-1)[0];

  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [msgs.length, room]);

  return (
    <div className="flex h-full flex-col">
      <div role="tablist" aria-label="Chat room" className="mb-3 grid grid-cols-2 rounded-full bg-panel p-1">
        {(["all", "team"] as const).map((r) => (
          <button key={r} role="tab" aria-selected={room === r} type="button" onClick={() => setRoom(r)}
            disabled={r === "team" && v.teamSize === 1}
            className={`min-h-[40px] rounded-full text-sm font-semibold ${room === r ? "bg-panel-2 text-text" : "text-muted"} disabled:opacity-40`}>
            {r === "all" ? "Everyone" : v.teamSize === 1 ? "Team (solo game)" : "My team"}
          </button>
        ))}
      </div>

      {pinned && room === "all" && (
        <div className="mb-3 flex gap-3 rounded-2xl border border-accent/40 bg-accent/10 p-3 text-sm">
          <PushPin size={18} weight="fill" className="mt-0.5 shrink-0 text-accent" aria-label="Pinned" />
          <p>{pinned.body}</p>
        </div>
      )}

      <ol className="min-h-0 flex-1 space-y-3 overflow-y-auto pb-2" aria-live="polite" aria-label="Messages">
        {msgs.length === 0 && <li className="py-10 text-center text-sm text-muted">No messages yet. Say something.</li>}
        {msgs.map((m) => {
          const p = player(v, m.playerId);
          const mine = m.playerId === v.meId;
          if (m.kind === "broadcast") {
            return (
              <li key={m.id} className="flex items-start gap-2 rounded-2xl bg-panel p-3 text-sm">
                <Megaphone size={18} className="mt-0.5 shrink-0 text-accent" aria-label="Announcement" />
                <p className="flex-1">{m.body}</p>
                {v.isStaff && (
                  <button type="button" className="text-xs text-muted hover:text-text" onClick={() => a.togglePin(m.id)}>
                    {m.pinned ? "Unpin" : "Pin"}
                  </button>
                )}
              </li>
            );
          }
          return (
            <li key={m.id} className={`flex items-end gap-2 ${mine ? "flex-row-reverse" : ""}`}>
              {!mine && <Avatar name={p?.name ?? "?"} hue={p?.hue ?? 0} size={28} />}
              <div className={`max-w-[78%] rounded-2xl px-3 py-2 text-sm ${mine ? "bg-accent text-accent-ink" : "bg-panel-2"}`}>
                {!mine && <p className="text-xs font-semibold text-muted">{p?.name}</p>}
                {m.body}
              </div>
            </li>
          );
        })}
        <li ref={endRef} aria-hidden />
      </ol>

      {err && <p className="text-xs text-purge" role="alert">{err}</p>}
      {v.isStaff && room === "all" && (
        <label className="flex min-h-[36px] items-center gap-2 pt-2 text-xs text-muted">
          <input type="checkbox" className="accent-[var(--accent)]" checked={announce} onChange={(e) => setAnnounce(e.target.checked)} />
          Send as announcement (mods can pin it)
        </label>
      )}
      <form className="flex gap-2 pt-2" onSubmit={async (e) => {
        e.preventDefault();
        const body = text;
        setText("");
        const r = await a.sendChat(body, room === "team", announce && room === "all");
        setErr(r);
        if (r) setText(body);
      }}>
        <label htmlFor="chat-in" className="sr-only">Message {room === "all" ? "everyone" : "your team"}</label>
        <input id="chat-in" className="field" value={text} onChange={(e) => setText(e.target.value)} maxLength={500}
          placeholder={room === "all" ? "Message everyone" : "Message your team"} autoComplete="off" enterKeyHint="send" />
        <button className="btn btn-primary px-4" disabled={!text.trim()} aria-label="Send"><PaperPlaneRight size={18} weight="fill" aria-hidden /></button>
      </form>
    </div>
  );
}
