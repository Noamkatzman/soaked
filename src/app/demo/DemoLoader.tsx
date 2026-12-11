"use client";
import dynamic from "next/dynamic";
import { PageSkeleton } from "@/components/live/Skeleton";

// The demo lives entirely in the browser (localStorage, clock, bots), so skip the server render.
const DemoApp = dynamic(() => import("@/components/demo/DemoApp"), {
  ssr: false,
  loading: () => <PageSkeleton />,
});

export default function DemoLoader() {
  return <DemoApp />;
}
