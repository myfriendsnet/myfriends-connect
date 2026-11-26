import { useCallback, useEffect, useState } from "react";

import { supabase } from "@/integrations/supabase/client";

export type SiteSettings = Record<string, boolean | string | number | null>;

export function useSiteSettings() {
  const [settings, setSettings] = useState<SiteSettings>({});
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const { data } = await supabase.from("site_settings").select("key, value");
    const next: SiteSettings = {};
    for (const row of data ?? []) next[row.key] = row.value as boolean | string | number | null;
    setSettings(next);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return { settings, loading, refresh: () => void load() };
}
