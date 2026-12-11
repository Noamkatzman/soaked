"use client";
import dynamic from "next/dynamic";

// The demo lives entirely in the browser (localStorage, clock, bots), so skip the server render.
const DemoApp = dynamic(() => import("@/components/demo/DemoApp"), {
  ssr: false,
  loading: () => (
    <div className="mx-auto max-w-[480px] space-y-4 px-4 pt-6" aria-busy="true" aria-label="Loading demo">
      <div className="h-8 w-2/3 animate-pulse rounded-lg bg-panel" />
      <div className="h-[300px] animate-pulse rounded-2xl bg-panel" />
      <div className="h-32 animate-pulse rounded-2xl bg-panel" />
    </div>
  ),
});

export default function DemoLoader() {
  return <DemoApp />;
}
