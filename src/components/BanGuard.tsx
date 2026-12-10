"use client";

import { useEffect, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useStore } from "@/context/StoreContext";

export default function BanGuard() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const { user, profile, showToast } = useStore();
  const kickedRef = useRef(false);

  useEffect(() => {
    if (!user || !profile?.is_banned || kickedRef.current) return;
    kickedRef.current = true;

    const kickUser = async () => {
      await supabase.auth.signOut();
      showToast(
        profile.banned_reason
          ? `Account suspended: ${profile.banned_reason}`
          : "Your account has been suspended by the store administrator.",
        "error"
      );
      router.replace("/auth");
    };

    kickUser();
  }, [user, profile, supabase, showToast, router]);

  return null;
}