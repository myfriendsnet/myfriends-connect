import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  assertAdmin,
  buildAnalytics,
  getAdminClient,
  handleFromEmail,
  isAdmin,
  writeAuditLog,
} from "@/lib/admin.server";

export const bootstrapAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId, claims } = context;
    const admin = await getAdminClient();
    const email = (claims as { email?: string }).email ?? null;

    const { data: existing } = await admin
      .from("profiles")
      .select("id, status")
      .eq("id", userId)
      .maybeSingle();

    if (!existing) {
      await admin.from("profiles").insert({
        id: userId,
        email,
        display_name: (email ?? "New member").split("@")[0]!,
        handle: handleFromEmail(email, userId),
      });
    } else {
      await admin.from("profiles").update({ last_seen_at: new Date().toISOString() }).eq("id", userId);
    }

    const { count } = await admin
      .from("user_roles")
      .select("id", { count: "exact", head: true })
      .eq("role", "admin");

    if (!count) {
      await admin.from("user_roles").insert({ user_id: userId, role: "admin" });
      await writeAuditLog(admin, {
        actorId: userId,
        actorLabel: email ?? userId,
        action: "bootstrap.admin",
        target: email ?? userId,
        level: "warn",
      });
    }

    const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", userId);
    const { data: profile } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();

    return {
      userId,
      email,
      roles: (roles ?? []).map((r) => r.role as string),
      isAdmin: (roles ?? []).some((r) => r.role === "admin"),
      profile,
    };
  });

export const getMyAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", userId);
    const { data: profile } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
    return {
      userId,
      roles: (roles ?? []).map((r) => r.role as string),
      isAdmin: (roles ?? []).some((r) => r.role === "admin"),
      profile,
    };
  });

export const adminListUsers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { query?: string; page?: number; pageSize?: number }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const pageSize = Math.min(Math.max(data.pageSize ?? 8, 1), 50);
    const page = Math.max(data.page ?? 1, 1);
    const from = (page - 1) * pageSize;

    let query = context.supabase
      .from("profiles")
      .select("id, email, display_name, handle, country, avatar_url, status, peers, created_at, last_seen_at", {
        count: "exact",
      })
      .order("created_at", { ascending: false })
      .range(from, from + pageSize - 1);

    const q = data.query?.trim();
    if (q) {
      query = query.or(
        `display_name.ilike.%${q}%,handle.ilike.%${q}%,email.ilike.%${q}%,country.ilike.%${q}%`,
      );
    }

    const { data: rows, count, error } = await query;
    if (error) throw new Error(error.message);

    const ids = (rows ?? []).map((r) => r.id);
    const { data: roleRows } = ids.length
      ? await context.supabase.from("user_roles").select("user_id, role").in("user_id", ids)
      : { data: [] as { user_id: string; role: string }[] };

    return {
      total: count ?? 0,
      page,
      pageSize,
      users: (rows ?? []).map((r) => ({
        ...r,
        roles: (roleRows ?? []).filter((x) => x.user_id === r.id).map((x) => x.role as string),
      })),
    };
  });

export const adminSetUserStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string; status: "active" | "suspended" }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const admin = await getAdminClient();
    const { error } = await admin.from("profiles").update({ status: data.status }).eq("id", data.userId);
    if (error) throw new Error(error.message);
    await writeAuditLog(admin, {
      actorId: context.userId,
      actorLabel: (context.claims as { email?: string }).email ?? context.userId,
      action: data.status === "suspended" ? "user.suspend" : "user.restore",
      target: data.userId,
      level: data.status === "suspended" ? "warn" : "info",
    });
    return { ok: true };
  });

export const adminSetUserRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string; role: "admin" | "moderator"; grant: boolean }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    if (data.userId === context.userId && data.role === "admin" && !data.grant) {
      throw new Error("You cannot revoke your own admin role");
    }
    const admin = await getAdminClient();
    if (data.grant) {
      const { error } = await admin
        .from("user_roles")
        .upsert({ user_id: data.userId, role: data.role }, { onConflict: "user_id,role" });
      if (error) throw new Error(error.message);
    } else {
      const { error } = await admin
        .from("user_roles")
        .delete()
        .eq("user_id", data.userId)
        .eq("role", data.role);
      if (error) throw new Error(error.message);
    }
    await writeAuditLog(admin, {
      actorId: context.userId,
      actorLabel: (context.claims as { email?: string }).email ?? context.userId,
      action: data.grant ? `role.grant.${data.role}` : `role.revoke.${data.role}`,
      target: data.userId,
      level: "warn",
    });
    return { ok: true };
  });

export const adminDeleteUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    if (data.userId === context.userId) throw new Error("You cannot delete your own account");
    const admin = await getAdminClient();
    const { error } = await admin.auth.admin.deleteUser(data.userId);
    if (error) throw new Error(error.message);
    await writeAuditLog(admin, {
      actorId: context.userId,
      actorLabel: (context.claims as { email?: string }).email ?? context.userId,
      action: "user.delete",
      target: data.userId,
      level: "warn",
    });
    return { ok: true };
  });

export const adminAnalytics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data, error } = await context.supabase
      .from("profiles")
      .select("created_at, last_seen_at, status, country");
    if (error) throw new Error(error.message);
    return buildAnalytics(data ?? []);
  });

export const adminListLogs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data, error } = await context.supabase
      .from("admin_audit_log")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const adminSaveSetting = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { key: string; value: boolean | string }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const admin = await getAdminClient();
    const { error } = await admin
      .from("site_settings")
      .upsert(
        {
          key: data.key,
          value: data.value as never,
          updated_at: new Date().toISOString(),
          updated_by: context.userId,
        },
        { onConflict: "key" },
      );
    if (error) throw new Error(error.message);
    await writeAuditLog(admin, {
      actorId: context.userId,
      actorLabel: (context.claims as { email?: string }).email ?? context.userId,
      action: `setting.update.${data.key}`,
      target: String(data.value),
    });
    return { ok: true };
  });

export const checkIsAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => ({ isAdmin: await isAdmin(context.supabase, context.userId) }));
