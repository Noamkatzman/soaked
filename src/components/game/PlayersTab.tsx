"use client";
import { useGame } from "@/game/context";
import { Avatar, StatusPill } from "@/components/ui";
import { useT } from "@/i18n";

export function PlayersTab() {
  const { v } = useGame();
  const P = useT().players;
  const alive = v.players.filter((p) => p.alive).length;
  const teamAlive = (id: string) => v.players.some((p) => p.teamId === id && p.alive);
  const teams = [...v.teams].sort((a, b) => Number(teamAlive(b.id)) - Number(teamAlive(a.id)));
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-3 text-center">
        <Stat n={alive} label={P.stillIn} />
        <Stat n={v.players.length - alive} label={P.soaked} />
        <Stat n={v.bounties.length} label={P.bounties} />
      </div>
      <p className="text-xs text-muted">{P.secret}</p>
      {teams.map((t) => (
        <section key={t.id} aria-label={t.name}>
          {v.teamSize > 1 && <h2 className="mb-2 text-sm font-semibold text-muted">{t.name}</h2>}
          <ul className="card divide-y divide-line">
            {v.players.filter((p) => p.teamId === t.id).map((p) => (
              <li key={p.id} className="flex items-center gap-3 px-4 py-3">
                <Avatar name={p.name} hue={p.hue} size={36} out={!p.alive} />
                <span className={`font-medium ${p.alive ? "" : "text-muted line-through"}`}>
                  {p.name}{p.id === v.meId && <span className="text-muted"> {P.you}</span>}
                </span>
                <span className="ms-auto"><StatusPill status={p.status} /></span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <div className="card py-4">
      <p className="display text-4xl">{n}</p>
      <p className="text-xs text-muted">{label}</p>
    </div>
  );
}
