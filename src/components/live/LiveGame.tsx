"use client";
import Link from "next/link";
import { useUser } from "./useUser";
import { useLiveGame } from "@/game/useLiveGame";
import { GameProvider } from "@/game/context";
import { GameShell } from "@/components/game/GameShell";
import { PageSkeleton } from "./Skeleton";
import { Lobby } from "./Lobby";
import { useT } from "@/i18n";
import { PushCard } from "./PushCard";

export default function LiveGame() {
  const user = useUser();
  return user ? <Inner id={location.pathname.split("/").pop()!} /> : null;
}

function Inner({ id }: { id: string }) {
  const { raw, view, actions, error, reload } = useLiveGame(id);
  const T = useT();
  const t = T.live;
  if (error && !raw) {
    return (
      <main className="mx-auto max-w-[480px] px-5 pt-16">
        <h1 className="display text-5xl">{t.cantOpen}</h1>
        <p className="mt-3 text-muted" role="alert">{/not_in_game|game_not_found/.test(error) || error === T.errors.game_not_found || error === T.errors.not_in_game ? t.notInGame : error}</p>
        <div className="mt-8 flex gap-3">
          <button type="button" className="btn btn-ghost" onClick={reload}>{t.tryAgain}</button>
          <Link href="/games" className="btn btn-primary">{t.yourGames}</Link>
        </div>
      </main>
    );
  }
  if (!raw) return <PageSkeleton />;
  if (raw.game.status === "lobby" || !view) return <Lobby raw={raw} reload={reload} />;
  return (
    <GameProvider v={view} a={actions}>
      <GameShell alertsTop={<PushCard />} bar={
        <div className="flex items-center border-t border-line bg-panel/60 px-4 text-xs text-muted">
          <Link href="/games" className="flex min-h-[36px] items-center hover:text-text">{t.allGames}</Link>
          {error && <span className="ms-auto text-purge" role="status">{t.connTrouble}</span>}
        </div>
      } />
    </GameProvider>
  );
}
