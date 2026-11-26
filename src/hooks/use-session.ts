import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";
import { bootstrapAccount } from "@/lib/admin.functions";

export type AccessState = {
  loading: boolean;
  session: Session | null;
  isAdmin: boolean;
  email: string | null;
  displayName: string | null;
};

export function useSession(): AccessState {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [displayName, setDisplayName] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const sync = async (next: Session | null) => {
      if (!active) return;
      setSession(next);
      if (!next) {
        setIsAdmin(false);
        setDisplayName(null);
        setLoading(false);
        return;
      }
      try {
        const result = await bootstrapAccount();
        if (!active) return;
        setIsAdmin(result.isAdmin);
        setDisplayName(result.profile?.display_name ?? null);
      } catch {
        if (active) setIsAdmin(false);
      } finally {
        if (active) setLoading(false);
      }
    };

    const { data: sub } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === "TOKEN_REFRESHED") return;
      void sync(next);
    });

    void supabase.auth.getSession().then(({ data }) => void sync(data.session));

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return {
    loading,
    session,
    isAdmin,
    email: session?.user.email ?? null,
    displayName,
  };
}
