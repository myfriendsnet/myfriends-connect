-- ════════════════════════════════════════════════════════════════════════════
-- FULL_SCHEMA.sql — ПОЛНАЯ схема базы MyFriends для НОВОГО (пустого) проекта Supabase:
--   1) базовая схема сайта (профили, роли, настройки, журнал) — две исходные миграции;
--   2) лицензирование устройств (devices, device_blacklist, ограничитель частоты).
-- Запустите один раз в SQL Editor → Run. НЕ запускайте повторно в проекте, где базовая схема уже есть
-- (CREATE TYPE/TABLE упадёт): там выполняйте только LICENSING_SETUP.sql.
-- ════════════════════════════════════════════════════════════════════════════

-- ───── 20260827173027_6f705d63-d159-4a91-81d7-509c41e21f47.sql ─────
CREATE TYPE public.app_role AS ENUM ('admin','moderator','user');

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  display_name text NOT NULL DEFAULT 'New member',
  handle text NOT NULL,
  country text NOT NULL DEFAULT '—',
  avatar_url text,
  status text NOT NULL DEFAULT 'active',
  peers integer NOT NULL DEFAULT 0,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (handle)
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role);
$$;

CREATE TABLE public.site_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);
GRANT SELECT ON public.site_settings TO anon, authenticated;
GRANT ALL ON public.site_settings TO service_role;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.admin_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid,
  actor_label text NOT NULL DEFAULT 'system',
  level text NOT NULL DEFAULT 'info',
  action text NOT NULL,
  target text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.admin_audit_log TO authenticated;
GRANT ALL ON public.admin_audit_log TO service_role;
ALTER TABLE public.admin_audit_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "profiles_select_authenticated" ON public.profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "profiles_insert_own" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles_update_admin" ON public.profiles FOR UPDATE TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE POLICY "user_roles_select_self_or_admin" ON public.user_roles FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(),'admin'));

CREATE POLICY "site_settings_public_read" ON public.site_settings FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "audit_select_admin" ON public.admin_audit_log FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));

CREATE OR REPLACE FUNCTION public.touch_updated_at() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;
CREATE TRIGGER profiles_touch_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

INSERT INTO public.site_settings (key, value) VALUES
  ('flag_mesh', 'true'::jsonb),
  ('flag_stories', 'false'::jsonb),
  ('flag_calls', 'true'::jsonb),
  ('flag_relay', 'true'::jsonb),
  ('mod_spam', 'true'::jsonb),
  ('mod_media', 'true'::jsonb),
  ('mod_reports', 'true'::jsonb),
  ('mod_shadow', 'false'::jsonb),
  ('announcement_enabled', 'true'::jsonb),
  ('announcement_text', '"MY-FRIENDS.NET mesh v2.4 is rolling out worldwide."'::jsonb);

-- ───── 20260827173036_8b6dc189-a85b-4a29-b1e6-007cc5a5ceb2.sql ─────
REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

-- ───── лицензирование устройств ─────
-- ════════════════════════════════════════════════════════════════════════════
-- Лицензирование устройств MyFriends: база устройств, дата лицензии (пробный период), чёрный список.
-- Регистрацию выполняет Edge Function `register-device` (проверка подписи Ed25519, чёрный список,
-- пробный период) под ролью service_role. Из приложения и браузера таблицы напрямую недоступны.
--
-- ВЫПОЛНЯТЬ целиком в Supabase → SQL Editor → Run.
-- Скрипт можно запускать повторно: ничего не стирает. Требует базовой схемы сайта (has_role, touch_updated_at,
-- site_settings, admin_audit_log) — для пустого проекта используйте FULL_SCHEMA.sql, там она уже включена.
-- ════════════════════════════════════════════════════════════════════════════

-- Если ранее выполнялась промежуточная версия с функцией регистрации, вызываемой анонимно, — удаляем её:
-- она обходила бы проверку подписи.
DROP FUNCTION IF EXISTS public.register_device(jsonb);

-- ── Устройства ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Идентификатор устройства. Для Android это ANDROID_ID: серийный номер (Build.SERIAL) сторонним
  -- приложениям с Android 10 недоступен. Уникален: повторная установка того же устройства НЕ даёт новый пробный месяц.
  device_id text NOT NULL UNIQUE,
  serial text,                                   -- серийный номер, если система его отдала (обычно пусто)
  public_key text NOT NULL,                      -- "Ed25519:<64 hex>", последний зарегистрированный ключ
  app_version text NOT NULL,
  device_model text,
  os_version text,
  platform text NOT NULL DEFAULT 'android',
  key_verified boolean NOT NULL DEFAULT false,   -- true: приложение подтвердило владение ключом подписью Ed25519
  license_type text NOT NULL DEFAULT 'trial' CHECK (license_type IN ('trial','full')),
  license_started_at timestamptz NOT NULL DEFAULT now(),
  license_expires_at timestamptz,                -- NULL допустим только для бессрочной лицензии (full)
  license_accepted_version text,                 -- версия текста лицензии, с которой согласился пользователь
  license_accepted_at timestamptz,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','blocked')),
  registration_count integer NOT NULL DEFAULT 1, -- сколько раз приходил с новым ключом (переустановки)
  notes text NOT NULL DEFAULT '',
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT devices_trial_has_expiry CHECK (license_type = 'full' OR license_expires_at IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS devices_public_key_idx ON public.devices (public_key);
CREATE INDEX IF NOT EXISTS devices_serial_idx ON public.devices (serial) WHERE serial IS NOT NULL;
CREATE INDEX IF NOT EXISTS devices_expires_idx ON public.devices (license_expires_at);
CREATE INDEX IF NOT EXISTS devices_last_seen_idx ON public.devices (last_seen_at DESC);

-- ── Чёрный список ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.device_blacklist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('device_id','serial','public_key')),
  value text NOT NULL,
  reason text NOT NULL DEFAULT '',
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (kind, value)
);

-- ── Счётчик запросов для ограничения частоты (по IP) ───────────────────────
CREATE TABLE IF NOT EXISTS public.device_register_rate (
  ip text PRIMARY KEY,
  window_start timestamptz NOT NULL DEFAULT now(),
  hits integer NOT NULL DEFAULT 0
);

-- ── Права: приложение и браузер не имеют доступа; читать может только администратор ───────
REVOKE ALL ON public.devices, public.device_blacklist, public.device_register_rate FROM anon, authenticated;
GRANT SELECT ON public.devices, public.device_blacklist TO authenticated;
GRANT ALL ON public.devices, public.device_blacklist, public.device_register_rate TO service_role;

ALTER TABLE public.devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.device_blacklist ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.device_register_rate ENABLE ROW LEVEL SECURITY;   -- без политик: доступ только у service_role

DROP POLICY IF EXISTS "devices_select_admin" ON public.devices;
CREATE POLICY "devices_select_admin" ON public.devices
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "device_blacklist_select_admin" ON public.device_blacklist;
CREATE POLICY "device_blacklist_select_admin" ON public.device_blacklist
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

DROP TRIGGER IF EXISTS devices_touch_updated_at ON public.devices;
CREATE TRIGGER devices_touch_updated_at BEFORE UPDATE ON public.devices
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Длительность пробного периода в календарных месяцах (меняется строкой в таблице, без правки кода).
INSERT INTO public.site_settings (key, value) VALUES ('license_trial_months', '1'::jsonb)
  ON CONFLICT (key) DO NOTHING;

-- ── Ограничение частоты: вызывает ТОЛЬКО Edge Function (service_role) ──────
-- Возвращает true, если с этого IP за окно p_window_seconds секунд уже больше p_max запросов.
CREATE OR REPLACE FUNCTION public.license_rate_hit(p_ip text, p_max integer, p_window_seconds integer)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_hits integer;
BEGIN
  INSERT INTO public.device_register_rate AS r (ip, window_start, hits)
  VALUES (p_ip, now(), 1)
  ON CONFLICT (ip) DO UPDATE SET
    hits = CASE WHEN r.window_start < now() - make_interval(secs => p_window_seconds)
                THEN 1 ELSE r.hits + 1 END,
    window_start = CASE WHEN r.window_start < now() - make_interval(secs => p_window_seconds)
                        THEN now() ELSE r.window_start END
  RETURNING hits INTO v_hits;

  IF random() < 0.02 THEN
    DELETE FROM public.device_register_rate WHERE window_start < now() - interval '1 day';
  END IF;

  RETURN v_hits > p_max;
END;
$$;

REVOKE ALL ON FUNCTION public.license_rate_hit(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.license_rate_hit(text, integer, integer) TO service_role;
