"use client";
import { useGame } from "@/game/context";
import { Avatar, StatusPill } from "@/components/ui";

export function PlayersTab() {
  const { v } = useGame();
  const alive = v.players.filter((p) => p.alive).length;
  const teamAlive = (id: string) => v.players.some((p) => p.teamId === id && p.alive);
  const teams = [...v.teams].sort((a, b) => Number(teamAlive(b.id)) - Number(teamAlive(a.id)));
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-3 text-center">
        <Stat n={alive} label="still in" />
        <Stat n={v.players.length - alive} label="soaked" />
        <Stat n={v.bounties.length} label="bounties" />
      </div>
      <p className="text-xs text-muted">Nobody can see who is hunting whom. Only you know your own target.</p>
      {teams.map((t) => (
        <section key={t.id} aria-label={t.name}>
          {v.teamSize > 1 && <h2 className="mb-2 text-sm font-semibold text-muted">{t.name}</h2>}
          <ul className="card divide-y divide-line">
            {v.players.filter((p) => p.teamId === t.id).map((p) => (
              <li key={p.id} className="flex items-center gap-3 px-4 py-3">
                <Avatar name={p.name} hue={p.hue} size={36} out={!p.alive} />
                <span className={`font-medium ${p.alive ? "" : "text-muted line-through"}`}>
                  {p.name}{p.id === v.meId && <span className="text-muted"> (you)</span>}
                </span>
                <span className="ml-auto"><StatusPill status={p.status} /></span>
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
