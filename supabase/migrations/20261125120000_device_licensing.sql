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
