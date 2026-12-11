import Home from "@/components/Home";

const authReady = !!process.env.NEXT_PUBLIC_SUPABASE_URL && !!process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export default function Page() {
  return <Home authReady={authReady} />;
}
