"use client";
import dynamic from "next/dynamic";
import { PageSkeleton } from "@/components/live/Skeleton";
const Join = dynamic(() => import("@/components/live/Join"), { ssr: false, loading: () => <PageSkeleton label="Loading invite" /> });
export default function Loader() { return <Join />; }
