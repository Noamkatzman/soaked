"use client";
import dynamic from "next/dynamic";
import { PageSkeleton } from "@/components/live/Skeleton";
const Callback = dynamic(() => import("@/components/live/Callback"), { ssr: false, loading: () => <PageSkeleton label="Signing you in" /> });
export default function Loader() { return <Callback />; }
