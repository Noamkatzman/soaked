"use client";
import { createContext, useContext, type ReactNode } from "react";
import type { GameActions, GameView } from "./types";

const Ctx = createContext<{ v: GameView; a: GameActions } | null>(null);

export function GameProvider({ v, a, children }: { v: GameView; a: GameActions; children: ReactNode }) {
  return <Ctx.Provider value={{ v, a }}>{children}</Ctx.Provider>;
}

export function useGame() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useGame outside GameProvider");
  return c;
}
