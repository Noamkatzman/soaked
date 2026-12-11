"use client";
import Link from "next/link";
import { useUser } from "./useUser";
import { useLiveGame } from "@/game/useLiveGame";
import { GameProvider } from "@/game/context";
import { GameShell } from "@/components/game/GameShell";
import { PageSkeleton } from "./Skeleton";
import { Lobby } from "./Lobby";

export default function LiveGame() {
  const user = useUser();
  return user ? <Inner id={location.pathname.split("/").pop()!} /> : null;
}

function Inner({ id }: { id: string }) {
  const { raw, view, actions, error, reload } = useLiveGame(id);
  if (error && !raw) {
    return (
      <main className="mx-auto max-w-[480px] px-5 pt-16">
        <h1 className="display text-5xl">Can&apos;t open game</h1>
        <p className="mt-3 text-muted" role="alert">{error === "not_in_game" || error === "No game with that code." ? "You're not in this game. Ask for the code." : error}</p>
        <div className="mt-8 flex gap-3">
          <button type="button" className="btn btn-ghost" onClick={reload}>Try again</button>
          <Link href="/games" className="btn btn-primary">Your games</Link>
        </div>
      </main>
    );
  }
  if (!raw) return <PageSkeleton label="Loading game" />;
  if (raw.game.status === "lobby" || !view) return <Lobby raw={raw} reload={reload} />;
  return (
    <GameProvider v={view} a={actions}>
      <GameShell bar={
        <div className="flex items-center border-t border-line bg-panel/60 px-4 text-xs text-muted">
          <Link href="/games" className="flex min-h-[36px] items-center hover:text-text">All games</Link>
          {error && <span className="ml-auto text-purge" role="status">Connection trouble. Retrying.</span>}
        </div>
      } />
    </GameProvider>
  );
}
