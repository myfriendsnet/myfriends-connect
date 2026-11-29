// Supabase Edge Function: регистрация устройства приложения MyFriends.
//   POST https://<project>.supabase.co/functions/v1/register-device
// Вызывается приложением без входа в аккаунт (verify_jwt = false). Описание тела и ответов — LICENSING.md.
// Весь код в ОДНОМ файле: его можно вставить в редактор Dashboard или развернуть через CLI.
// Защита: формат данных, подпись Ed25519 (владение ключом), ограничение частоты, чёрный список.
// Работает под service_role (обходит RLS): SUPABASE_URL и SUPABASE_SERVICE_ROLE_KEY Supabase подставляет сам.
import { createClient } from "npm:@supabase/supabase-js@2";

// deno-lint-ignore-file no-explicit-any
type Db = any;

async function writeAuditLog(
  admin: Db,
  entry: { actorLabel: string; action: string; target?: string; level?: string },
) {
  await admin.from("admin_audit_log").insert({
    actor_id: null,
    actor_label: entry.actorLabel,
    action: entry.action,
    target: entry.target ?? "",
    level: entry.level ?? "info",
  });
}

// ── Проверка входных данных ────────────────────────────────────────────────
const DEVICE_ID_RE = /^[A-Za-z0-9._:-]{8,128}$/;
const SERIAL_RE = /^[A-Za-z0-9._:-]{1,64}$/;
const PUBKEY_RE = /^Ed25519:[0-9A-Fa-f]{64}$/;
const VERSION_RE = /^[A-Za-z0-9._+-]{1,32}$/;
const SIG_RE = /^[0-9a-fA-F]{128}$/;
// Значения, которые Android отдаёт вместо настоящего серийника: считаем, что серийника нет.
const SERIAL_JUNK = new Set(["unknown", "null", "0", "00000000", "0123456789abcdef", "none", "n/a"]);

export const MAX_BODY_BYTES = 4096;
const TS_WINDOW_SEC = 3 * 24 * 3600; // допустимый перекос часов телефона относительно сервера

export type LicenseInfo = {
  type: "trial" | "full";
  started_at: string;
  expires_at: string | null;
  started_ts: number; // то же в секундах Unix — приложению проще, чем разбирать ISO-строки
  expires_ts: number | null;
  days_left: number | null; // null — бессрочная
  expired: boolean;
};

type Result = { http: number; json: Record<string, unknown> };

const fail = (http: number, error: string, extra: Record<string, unknown> = {}): Result => ({
  http,
  json: { ok: false, error, ...extra },
});

function cleanText(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null;
  // eslint-disable-next-line no-control-regex
  const s = v.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);
  return s || null;
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

// Прибавить календарные месяцы в UTC, не вылезая за конец месяца (31 января + 1 мес = 28/29 февраля).
export function addMonths(from: Date, months: number): Date {
  const y = from.getUTCFullYear();
  const m = from.getUTCMonth() + months;
  const targetY = y + Math.floor(m / 12);
  const targetM = ((m % 12) + 12) % 12;
  const daysInTarget = new Date(Date.UTC(targetY, targetM + 1, 0)).getUTCDate();
  const day = Math.min(from.getUTCDate(), daysInTarget);
  return new Date(
    Date.UTC(
      targetY,
      targetM,
      day,
      from.getUTCHours(),
      from.getUTCMinutes(),
      from.getUTCSeconds(),
      from.getUTCMilliseconds(),
    ),
  );
}

export function licenseInfo(row: {
  license_type: string;
  license_started_at: string;
  license_expires_at: string | null;
}): LicenseInfo {
  const now = Date.now();
  const type = row.license_type === "full" ? "full" : "trial";
  const exp = row.license_expires_at ? new Date(row.license_expires_at).getTime() : null;
  return {
    type,
    started_at: row.license_started_at,
    expires_at: row.license_expires_at,
    started_ts: Math.floor(new Date(row.license_started_at).getTime() / 1000),
    expires_ts: exp === null ? null : Math.floor(exp / 1000),
    days_left: exp === null ? null : Math.max(0, Math.ceil((exp - now) / 86_400_000)),
    expired: exp !== null && exp <= now,
  };
}

// Подпись доказывает, что приложение владеет закрытым ключом, чей публичный ключ оно регистрирует
// (RFC 8032 Ed25519; в приложении это mf_ed25519.c). Сначала встроенный WebCrypto (Supabase Edge Runtime = Deno
// поддерживает Ed25519), если его нет — чистая JS-реализация @noble/curves. Если не сработало НИ ОДНО:
// "unavailable" — регистрация отклоняется (fail-closed), а не принимается «на слово».
async function verifyEd25519(
  publicKeyHex: string,
  message: string,
  sigHex: string,
): Promise<"valid" | "invalid" | "unavailable"> {
  const pk = hexToBytes(publicKeyHex);
  const sig = hexToBytes(sigHex);
  const data = new TextEncoder().encode(message);
  for (const name of ["Ed25519", "NODE-ED25519"]) {
    try {
      const alg = name === "Ed25519" ? { name } : { name, namedCurve: "NODE-ED25519" };
      const key = await crypto.subtle.importKey("raw", pk, alg as never, false, ["verify"]);
      const ok = await crypto.subtle.verify({ name } as never, key, sig, data);
      return ok ? "valid" : "invalid";
    } catch {
      // пробуем следующее имя алгоритма
    }
  }
  try {
    const noble = await import("npm:@noble/curves@1.4.2/ed25519");
    return noble.ed25519.verify(sig, data, pk) ? "valid" : "invalid";
  } catch (e) {
    console.error("[register-device] Ed25519 verify unavailable:", e);
    return "unavailable";
  }
}

export function registrationMessage(deviceId: string, appVersion: string, ts: number): string {
  return `MFREG1\n${deviceId}\n${appVersion}\n${ts}`;
}

async function trialMonths(admin: Db): Promise<number> {
  const { data } = await admin.from("site_settings").select("value").eq("key", "license_trial_months").maybeSingle();
  const n = Number(data?.value);
  return Number.isFinite(n) && n >= 1 && n <= 24 ? Math.floor(n) : 1;
}

// Чёрный список: совпадение по идентификатору устройства, серийному номеру или публичному ключу.
export async function findBlacklisted(
  admin: Db,
  deviceId: string,
  serial: string | null,
  publicKey: string,
): Promise<{ kind: string; reason: string } | null> {
  const checks: [string, string][] = [["device_id", deviceId], ["public_key", publicKey]];
  if (serial) checks.push(["serial", serial]);
  for (const [kind, value] of checks) {
    const { data, error } = await admin
      .from("device_blacklist")
      .select("kind, reason")
      .eq("kind", kind)
      .eq("value", value)
      .limit(1)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (data) return data;
  }
  return null;
}

export async function registerDevice(admin: Db, body: unknown): Promise<Result> {
  if (!body || typeof body !== "object") return fail(400, "invalid_request");
  const b = body as Record<string, unknown>;

  const deviceId = typeof b.device_id === "string" ? b.device_id.trim() : "";
  const publicKeyRaw = typeof b.public_key === "string" ? b.public_key.trim() : "";
  const appVersion = typeof b.app_version === "string" ? b.app_version.trim() : "";
  if (!DEVICE_ID_RE.test(deviceId)) return fail(400, "invalid_request", { field: "device_id" });
  if (!PUBKEY_RE.test(publicKeyRaw)) return fail(400, "invalid_request", { field: "public_key" });
  if (!VERSION_RE.test(appVersion)) return fail(400, "invalid_request", { field: "app_version" });
  const publicKey = "Ed25519:" + publicKeyRaw.slice(8).toUpperCase();

  let serial: string | null = null;
  if (typeof b.serial === "string" && b.serial.trim()) {
    const s = b.serial.trim();
    if (SERIAL_RE.test(s) && !SERIAL_JUNK.has(s.toLowerCase())) serial = s;
  }

  const ts = Number(b.ts);
  const nowSec = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(ts) || Math.abs(nowSec - ts) > TS_WINDOW_SEC) return fail(400, "bad_timestamp", { server_time: nowSec });

  const sigHex = typeof b.sig === "string" ? b.sig.trim() : "";
  if (!SIG_RE.test(sigHex)) return fail(400, "bad_signature");
  const verdict = await verifyEd25519(publicKey.slice(8), registrationMessage(deviceId, appVersion, ts), sigHex);
  if (verdict === "invalid") return fail(400, "bad_signature");
  if (verdict === "unavailable") return fail(500, "server_error", { reason: "signature_check_unavailable" });
  const keyVerified = true; // дошли сюда — подпись проверена и верна

  // Платформа клиента: приложение Android или Windows (по умолчанию android — старые клиенты поле не шлют).
  const platform = b.platform === "windows" ? "windows" : "android";
  const deviceModel = cleanText(b.model, 64);
  const osVersion = cleanText(b.os, 32);
  const acceptedVersion = cleanText(b.license_version, 16);
  let acceptedAt: string | null = null;
  if (acceptedVersion) {
    const at = Number(b.accepted_at);
    const sec = Number.isFinite(at) && at > 0 && at <= nowSec + 3600 ? at : nowSec;
    acceptedAt = new Date(sec * 1000).toISOString();
  }

  // 1. Чёрный список — отказ в регистрации.
  const hit = await findBlacklisted(admin, deviceId, serial, publicKey);
  if (hit) {
    await writeAuditLog(admin, {
      actorLabel: "license",
      action: "device.register.denied",
      target: `${deviceId} (${hit.kind})`,
      level: "warn",
    });
    return fail(403, "blacklisted");
  }

  // 2. Уже зарегистрированное устройство: обновляем данные, пробный период НЕ сбрасываем.
  const nowIso = new Date().toISOString();
  const existing = await admin.from("devices").select("*").eq("device_id", deviceId).maybeSingle();
  if (existing.error) throw new Error(existing.error.message);

  if (existing.data) {
    const row = existing.data;
    if (row.status === "blocked") return fail(403, "blacklisted");
    const keyChanged = row.public_key !== publicKey;
    const patch: Record<string, unknown> = {
      public_key: publicKey,
      app_version: appVersion,
      platform,
      last_seen_at: nowIso,
      key_verified: keyVerified,
      registration_count: row.registration_count + (keyChanged ? 1 : 0),
    };
    if (serial) patch.serial = serial;
    if (deviceModel) patch.device_model = deviceModel;
    if (osVersion) patch.os_version = osVersion;
    if (acceptedVersion && row.license_accepted_version !== acceptedVersion) {
      patch.license_accepted_version = acceptedVersion;
      patch.license_accepted_at = acceptedAt;
    }
    const upd = await admin.from("devices").update(patch as never).eq("id", row.id).select("*").single();
    if (upd.error) throw new Error(upd.error.message);
    return ok(upd.data, false);
  }

  // 3. Новое устройство: пробный период.
  const months = await trialMonths(admin);
  const started = new Date();
  const ins = await admin
    .from("devices")
    .insert({
      device_id: deviceId,
      serial,
      public_key: publicKey,
      app_version: appVersion,
      platform,
      device_model: deviceModel,
      os_version: osVersion,
      key_verified: keyVerified,
      license_type: "trial",
      license_started_at: started.toISOString(),
      license_expires_at: addMonths(started, months).toISOString(),
      license_accepted_version: acceptedVersion,
      license_accepted_at: acceptedAt,
    })
    .select("*")
    .single();

  if (ins.error) {
    // Два запроса одновременно: второй упёрся в UNIQUE(device_id) — просто читаем созданную запись.
    if (ins.error.code === "23505") {
      const again = await admin.from("devices").select("*").eq("device_id", deviceId).single();
      if (again.error) throw new Error(again.error.message);
      return ok(again.data, false);
    }
    throw new Error(ins.error.message);
  }

  await writeAuditLog(admin, {
    actorLabel: "license",
    action: "device.register",
    target: `${deviceId} v${appVersion}`,
  });
  return ok(ins.data, true);
}

function ok(
  row: { license_type: string; license_started_at: string; license_expires_at: string | null },
  created: boolean,
): Result {
  return {
    http: 200,
    json: { ok: true, created, license: licenseInfo(row), server_time: Math.floor(Date.now() / 1000) },
  };
}

// ── HTTP-обёртка ───────────────────────────────────────────────────────────
// Ограничение частоты по IP: общее для всех экземпляров функции (SQL-функция license_rate_hit в базе).
// Если вызвать её не удалось (например, SQL ещё не выполнен) — запасной счётчик в памяти экземпляра:
// регистрацию из-за ограничителя не ломаем.
const hits = new Map<string, { n: number; reset: number }>();
const RATE_MAX = 60;
const RATE_WINDOW_S = 10 * 60;

function rateLimitedMemory(ip: string): boolean {
  const now = Date.now();
  if (hits.size > 5000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
  const cur = hits.get(ip);
  if (!cur || cur.reset < now) {
    hits.set(ip, { n: 1, reset: now + RATE_WINDOW_S * 1000 });
    return false;
  }
  cur.n += 1;
  return cur.n > RATE_MAX;
}

async function rateLimited(admin: Db, ip: string): Promise<boolean> {
  try {
    const { data, error } = await admin.rpc("license_rate_hit", {
      p_ip: ip.slice(0, 64),
      p_max: RATE_MAX,
      p_window_seconds: RATE_WINDOW_S,
    });
    if (!error && typeof data === "boolean") return data;
  } catch {
    // уходим на запасной счётчик
  }
  return rateLimitedMemory(ip);
}

function json(http: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status: http,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

export async function handleRegisterRequest(admin: Db, request: Request): Promise<Response> {
  const ip =
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown";
  if (await rateLimited(admin, ip)) return json(429, { ok: false, error: "rate_limited" });

  const len = Number(request.headers.get("content-length") ?? "0");
  if (len > MAX_BODY_BYTES) return json(413, { ok: false, error: "too_large" });
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) return json(413, { ok: false, error: "too_large" });

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return json(400, { ok: false, error: "invalid_json" });
  }

  try {
    const r = await registerDevice(admin, body);
    return json(r.http, r.json);
  } catch (e) {
    console.error("[register-device] failed:", e);
    return json(500, { ok: false, error: "server_error" });
  }
}

// ── Запуск ─────────────────────────────────────────────────────────────────
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

Deno.serve((request: Request) => {
  if (request.method !== "POST") {
    return new Response(JSON.stringify({ ok: false, error: "method_not_allowed" }), {
      status: 405,
      headers: { "content-type": "application/json; charset=utf-8", allow: "POST" },
    });
  }
  return handleRegisterRequest(admin, request);
});
