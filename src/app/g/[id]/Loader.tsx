"use client";
import dynamic from "next/dynamic";
import { PageSkeleton } from "@/components/live/Skeleton";
const LiveGame = dynamic(() => import("@/components/live/LiveGame"), { ssr: false, loading: () => <PageSkeleton label="Loading game" /> });
export default function Loader() { return <LiveGame />; }
