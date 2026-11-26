import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdmin, getAdminClient, writeAuditLog } from "@/lib/admin.server";

// Все функции — только для администратора (assertAdmin). Чтение идёт через клиент пользователя
// (RLS-политика admin), запись — через service_role, как в остальных admin-функциях.

type DeviceFilter = "all" | "trial" | "full" | "expired" | "blocked";
const BL_KINDS = ["device_id", "serial", "public_key"] as const;
type BlKind = (typeof BL_KINDS)[number];
const VALUE_RE = /^[A-Za-z0-9._:-]{1,160}$/;

const actor = (context: { userId: string; claims: unknown }) => ({
  actorId: context.userId,
  actorLabel: (context.claims as { email?: string }).email ?? context.userId,
});

export const adminDeviceStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const nowIso = new Date().toISOString();
    const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();
    const base = () => context.supabase.from("devices").select("id", { count: "exact", head: true });
    const num = (r: { count: number | null; error: { message: string } | null }) => {
      if (r.error) throw new Error(r.error.message);
      return r.count ?? 0;
    };
    const [total, trialActive, expired, full, blocked, newWeek] = (
      await Promise.all([
        base(),
        base().eq("license_type", "trial").gt("license_expires_at", nowIso).eq("status", "active"),
        base().eq("license_type", "trial").lte("license_expires_at", nowIso),
        base().eq("license_type", "full"),
        base().eq("status", "blocked"),
        base().gte("first_seen_at", weekAgo),
      ])
    ).map(num) as [number, number, number, number, number, number];
    return { total, trialActive, expired, full, blocked, newWeek };
  });

export const adminListDevices = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { query?: string; filter?: DeviceFilter; page?: number; pageSize?: number }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const pageSize = Math.min(Math.max(data.pageSize ?? 10, 1), 50);
    const page = Math.max(data.page ?? 1, 1);
    const from = (page - 1) * pageSize;
    const nowIso = new Date().toISOString();

    let q = context.supabase
      .from("devices")
      .select("*", { count: "exact" })
      .order("last_seen_at", { ascending: false })
      .range(from, from + pageSize - 1);

    switch (data.filter) {
      case "trial":
        q = q.eq("license_type", "trial").gt("license_expires_at", nowIso);
        break;
      case "full":
        q = q.eq("license_type", "full");
        break;
      case "expired":
        q = q.eq("license_type", "trial").lte("license_expires_at", nowIso);
        break;
      case "blocked":
        q = q.eq("status", "blocked");
        break;
    }

    // Поиск: оставляем только безопасные символы, чтобы не ломать синтаксис фильтра PostgREST.
    const term = (data.query ?? "").replace(/[^A-Za-z0-9._:\- ]/g, "").trim();
    if (term) {
      q = q.or(
        `device_id.ilike.%${term}%,serial.ilike.%${term}%,public_key.ilike.%${term}%,device_model.ilike.%${term}%,app_version.ilike.%${term}%`,
      );
    }

    const { data: rows, count, error } = await q;
    if (error) throw new Error(error.message);
    return { total: count ?? 0, page, pageSize, devices: rows ?? [] };
  });

// Изменить лицензию: продлить на N месяцев (от текущей даты окончания, а если она прошла — от сегодня),
// поставить дату вручную, либо сделать бессрочной / вернуть пробную.
export const adminSetDeviceLicense = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      id: string;
      mode: "extend_months" | "set_date" | "set_full" | "set_trial";
      months?: number;
      date?: string; // YYYY-MM-DD
    }) => input,
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { addMonths } = await import("@/lib/license-dates");
    const admin = await getAdminClient();

    const { data: dev, error: e1 } = await admin.from("devices").select("*").eq("id", data.id).single();
    if (e1) throw new Error(e1.message);

    const patch: Record<string, unknown> = {};
    let what = "";
    if (data.mode === "set_full") {
      patch.license_type = "full";
      patch.license_expires_at = null;
      what = "full (бессрочно)";
    } else if (data.mode === "extend_months") {
      const months = Math.floor(Number(data.months));
      if (!Number.isFinite(months) || months < 1 || months > 60) throw new Error("Некорректное число месяцев");
      const curExp = dev.license_expires_at ? new Date(dev.license_expires_at) : new Date();
      const startFrom = curExp.getTime() > Date.now() ? curExp : new Date();
      patch.license_type = "trial";
      patch.license_expires_at = addMonths(startFrom, months).toISOString();
      what = `+${months} мес.`;
    } else if (data.mode === "set_date" || data.mode === "set_trial") {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(data.date ?? "");
      if (!m) throw new Error("Дата в формате ГГГГ-ММ-ДД");
      const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 23, 59, 59));
      if (Number.isNaN(d.getTime())) throw new Error("Некорректная дата");
      patch.license_type = "trial";
      patch.license_expires_at = d.toISOString();
      what = `до ${data.date}`;
    }

    const { error } = await admin.from("devices").update(patch as never).eq("id", data.id);
    if (error) throw new Error(error.message);
    await writeAuditLog(admin, {
      ...actor(context),
      action: "device.license",
      target: `${dev.device_id}: ${what}`,
    });
    return { ok: true };
  });

export const adminSetDeviceNotes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; notes: string }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const admin = await getAdminClient();
    const { error } = await admin
      .from("devices")
      .update({ notes: data.notes.slice(0, 500) })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// Заблокировать устройство: статус blocked + запись в чёрный список по идентификатору, серийнику и ключу.
export const adminBlockDevice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; reason?: string }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const admin = await getAdminClient();
    const { data: dev, error: e1 } = await admin.from("devices").select("*").eq("id", data.id).single();
    if (e1) throw new Error(e1.message);

    const reason = (data.reason ?? "").slice(0, 200);
    const entries: { kind: BlKind; value: string; reason: string; created_by: string }[] = [
      { kind: "device_id", value: dev.device_id, reason, created_by: context.userId },
      { kind: "public_key", value: dev.public_key, reason, created_by: context.userId },
    ];
    if (dev.serial) entries.push({ kind: "serial", value: dev.serial, reason, created_by: context.userId });

    const { error: e2 } = await admin.from("device_blacklist").upsert(entries, { onConflict: "kind,value" });
    if (e2) throw new Error(e2.message);
    const { error: e3 } = await admin.from("devices").update({ status: "blocked" }).eq("id", data.id);
    if (e3) throw new Error(e3.message);

    await writeAuditLog(admin, { ...actor(context), action: "device.block", target: dev.device_id, level: "warn" });
    return { ok: true };
  });

export const adminUnblockDevice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const admin = await getAdminClient();
    const { data: dev, error: e1 } = await admin.from("devices").select("*").eq("id", data.id).single();
    if (e1) throw new Error(e1.message);

    const pairs: [BlKind, string][] = [
      ["device_id", dev.device_id],
      ["public_key", dev.public_key],
    ];
    if (dev.serial) pairs.push(["serial", dev.serial]);
    for (const [kind, value] of pairs) {
      const { error } = await admin.from("device_blacklist").delete().eq("kind", kind).eq("value", value);
      if (error) throw new Error(error.message);
    }
    const { error } = await admin.from("devices").update({ status: "active" }).eq("id", data.id);
    if (error) throw new Error(error.message);

    await writeAuditLog(admin, { ...actor(context), action: "device.unblock", target: dev.device_id });
    return { ok: true };
  });

export const adminListBlacklist = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data, error } = await context.supabase
      .from("device_blacklist")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

// Добавить в чёрный список вручную (например, серийный номер или идентификатор, присланный жалобой).
export const adminAddBlacklist = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { kind: BlKind; value: string; reason?: string }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    if (!BL_KINDS.includes(data.kind)) throw new Error("Неизвестный тип записи");
    const value = data.value.trim();
    if (!VALUE_RE.test(value)) throw new Error("Недопустимое значение");
    const admin = await getAdminClient();

    const { error } = await admin
      .from("device_blacklist")
      .upsert(
        [{ kind: data.kind, value, reason: (data.reason ?? "").slice(0, 200), created_by: context.userId }],
        { onConflict: "kind,value" },
      );
    if (error) throw new Error(error.message);
    // Если такое устройство уже в базе — сразу помечаем заблокированным.
    await admin.from("devices").update({ status: "blocked" }).eq(data.kind, value);

    await writeAuditLog(admin, {
      ...actor(context),
      action: "blacklist.add",
      target: `${data.kind}:${value}`,
      level: "warn",
    });
    return { ok: true };
  });

export const adminRemoveBlacklist = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const admin = await getAdminClient();
    const { data: row, error: e1 } = await admin.from("device_blacklist").select("*").eq("id", data.id).single();
    if (e1) throw new Error(e1.message);
    const { error } = await admin.from("device_blacklist").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    // Разблокируем устройство в базе, только если на нём не осталось других записей чёрного списка.
    const { data: dev } = await admin
      .from("devices")
      .select("*")
      .eq(row.kind as BlKind, row.value)
      .maybeSingle();
    if (dev) {
      const rest: [string, string][] = [
        ["device_id", dev.device_id],
        ["public_key", dev.public_key],
      ];
      if (dev.serial) rest.push(["serial", dev.serial]);
      let still = false;
      for (const [kind, value] of rest) {
        const { data: x } = await admin
          .from("device_blacklist")
          .select("id")
          .eq("kind", kind)
          .eq("value", value)
          .maybeSingle();
        if (x) still = true;
      }
      if (!still) await admin.from("devices").update({ status: "active" }).eq("id", dev.id);
    }
    await writeAuditLog(admin, {
      ...actor(context),
      action: "blacklist.remove",
      target: `${row.kind}:${row.value}`,
    });
    return { ok: true };
  });
