import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

export type Db = SupabaseClient<Database>;

export async function isAdmin(supabase: Db, userId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("has_role", {
    _user_id: userId,
    _role: "admin",
  });
  if (error) throw new Error(error.message);
  return data === true;
}

export async function assertAdmin(supabase: Db, userId: string): Promise<void> {
  if (!(await isAdmin(supabase, userId))) throw new Error("Forbidden");
}

export async function getAdminClient() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as Db;
}

export async function writeAuditLog(
  admin: Db,
  entry: { actorId: string; actorLabel: string; action: string; target?: string; level?: string },
) {
  await admin.from("admin_audit_log").insert({
    actor_id: entry.actorId,
    actor_label: entry.actorLabel,
    action: entry.action,
    target: entry.target ?? "",
    level: entry.level ?? "info",
  });
}

export function handleFromEmail(email: string | null | undefined, id: string): string {
  const base = (email ?? "member").split("@")[0]!.replace(/[^a-zA-Z0-9._-]/g, "").toLowerCase();
  return `@${base || "member"}.${id.slice(0, 4)}`;
}

type ProfileRow = {
  created_at: string;
  last_seen_at: string;
  status: string;
  country: string;
};

export function buildAnalytics(rows: ProfileRow[]) {
  const now = new Date();

  const months: { month: string; users: number; cumulative: number }[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const key = d.toISOString().slice(0, 7);
    const label = d.toLocaleString("en", { month: "short" });
    const users = rows.filter((r) => r.created_at.slice(0, 7) === key).length;
    months.push({ month: label, users, cumulative: 0 });
  }
  let running = rows.filter(
    (r) => new Date(r.created_at) < new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1)),
  ).length;
  for (const m of months) {
    running += m.users;
    m.cumulative = running;
  }

  const hours: { hour: string; nodes: number }[] = [];
  for (let i = 23; i >= 0; i--) {
    const start = new Date(now.getTime() - (i + 1) * 3600_000);
    const end = new Date(now.getTime() - i * 3600_000);
    const nodes = rows.filter((r) => {
      const seen = new Date(r.last_seen_at);
      return seen >= start && seen < end;
    }).length;
    hours.push({ hour: `${String(end.getUTCHours()).padStart(2, "0")}:00`, nodes });
  }

  const byCountry = new Map<string, number>();
  for (const r of rows) byCountry.set(r.country, (byCountry.get(r.country) ?? 0) + 1);
  const regions = [...byCountry.entries()]
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);

  const dayAgo = new Date(now.getTime() - 86_400_000);
  return {
    months,
    hours,
    regions,
    totals: {
      users: rows.length,
      active24h: rows.filter((r) => new Date(r.last_seen_at) >= dayAgo).length,
      suspended: rows.filter((r) => r.status === "suspended").length,
      newThisMonth: rows.filter((r) => r.created_at.slice(0, 7) === now.toISOString().slice(0, 7)).length,
    },
  };
}
