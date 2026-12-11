"use client";
import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Sb = SupabaseClient<any, "soaked", "soaked", any, any>;
let client: Sb | null = null;

/** Browser Supabase client, pointed at the `soaked` schema. Session lives in cookies. */
export function sb(): Sb {
  if (!client) {
    client = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      { db: { schema: "soaked" } },
    ) as unknown as Sb;
  }
  return client;
}

export const PROOF_BUCKET = "soaked-proofs";
