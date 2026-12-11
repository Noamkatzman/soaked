"use client";
import { useT } from "@/i18n";

export function PageSkeleton() {
  const t = useT();
  return (
    <div className="mx-auto max-w-[480px] space-y-4 px-5 pt-8" aria-busy="true" aria-label={t.loading}>
      <div className="h-8 w-1/2 animate-pulse rounded-lg bg-panel" />
      <div className="h-40 animate-pulse rounded-2xl bg-panel" />
      <div className="h-24 animate-pulse rounded-2xl bg-panel" />
    </div>
  );
}
