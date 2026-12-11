"use client";
import dynamic from "next/dynamic";
import { PageSkeleton } from "@/components/live/Skeleton";
const Login = dynamic(() => import("@/components/live/Login"), { ssr: false, loading: () => <PageSkeleton label="Loading sign in" /> });
export default function Loader() { return <Login />; }
