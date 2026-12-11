"use client";
import dynamic from "next/dynamic";
import { PageSkeleton } from "@/components/live/Skeleton";
const Games = dynamic(() => import("@/components/live/Games"), { ssr: false, loading: () => <PageSkeleton label="Loading your games" /> });
export default function Loader() { return <Games />; }
