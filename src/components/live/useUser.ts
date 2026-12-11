"use client";
import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { sb } from "@/lib/supabase";

/** Signed-in user, or sends the visitor to /login and back here afterwards. */
export function useUser() {
  const [user, setUser] = useState<User | null>(null);
  useEffect(() => {
    sb().auth.getUser().then(({ data }) => {
      if (data.user) setUser(data.user);
      else location.replace(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
    });
  }, []);
  return user;
}
