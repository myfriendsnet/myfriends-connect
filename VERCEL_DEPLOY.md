# Развёртывание сайта на Vercel

1. **Импорт:** репозиторий `myfriendsnet/myfriends-connect`, ветка `main`, Root Directory `./`, Application Preset
   `TanStack Start` (определился сам). Build and Output Settings — не менять.
2. **Environment Variables** (до первого деплоя): вставьте блок из `vercel.env.example` (все среды),
   затем отдельно добавьте `SUPABASE_SERVICE_ROLE_KEY` с галочкой **Sensitive**.
   Переменные `VITE_…` вшиваются при сборке: после их изменения нужен **Redeploy**.
3. **Create Project / Deploy.**
4. **Supabase → Authentication → URL Configuration:** Site URL = адрес сайта на Vercel (или ваш домен);
   Redirect URLs — добавьте `https://<адрес-сайта>/**` (для каждого адреса: `*.vercel.app` и свой домен).
5. **Вход через Google** (по желанию): Google Cloud Console → OAuth client (Web). Authorized redirect URI:
   `https://hqcovafdqacertpgdgrm.supabase.co/auth/v1/callback`. Полученные Client ID и Secret впишите в
   Supabase → Authentication → Sign In / Providers → Google.
6. **Администратор:** войдите на сайт, затем выдайте себе роль SQL-запросом (см. LICENSING.md / переписку).
   Пока администратора нет, им станет первый вошедший.

Если сайт после деплоя открывается с ошибкой 404 или сборка падает — пришлите лог сборки (Vercel → Deployments → Build Logs).
Возможная причина: сборка Lovable по умолчанию делается под Cloudflare. Тогда добавьте переменную `NITRO_PRESET=vercel` и сделайте Redeploy.
