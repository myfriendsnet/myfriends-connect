import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useI18n } from "@/lib/i18n";
import { useSession } from "@/hooks/use-session";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — MY-FRIENDS.NET" },
      {
        name: "description",
        content: "Sign in or create a MY-FRIENDS.NET account to access your feed and the admin control center.",
      },
      { property: "og:title", content: "Sign in to MY-FRIENDS.NET" },
      { property: "og:description", content: "Access your MY-FRIENDS.NET mesh account." },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { session } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (session) void navigate({ to: "/admin", replace: true });
  }, [session, navigate]);

  const signIn = async () => {
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(t("auth.welcome"));
  };

  const signUp = async () => {
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: window.location.origin + "/auth" },
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    if (!data.session) toast.success(t("auth.checkEmail"));
  };

  // Вход через Google — стандартный OAuth Supabase (раньше шёл через посредника Lovable, вне Lovable он не работает).
  // Нужно один раз включить Google в Supabase: Authentication → Sign In / Providers → Google (см. VERCEL_DEPLOY.md).
  const google = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin + "/auth" },
    });
    if (error) toast.error(error.message);
  };

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 pt-16 sm:px-6">
      <div className="glass-panel rounded-3xl p-6">
        <h1 className="font-display text-3xl font-extrabold">{t("auth.title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("auth.sub")}</p>

        <Tabs defaultValue="signin" className="mt-6">
          <TabsList className="grid w-full grid-cols-2 rounded-full p-1">
            <TabsTrigger value="signin" className="rounded-full">
              {t("auth.signIn")}
            </TabsTrigger>
            <TabsTrigger value="signup" className="rounded-full">
              {t("auth.signUp")}
            </TabsTrigger>
          </TabsList>

          <div className="mt-5 space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="email">{t("auth.email")}</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="rounded-2xl"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">{t("auth.password")}</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="rounded-2xl"
              />
            </div>
          </div>

          <TabsContent value="signin" className="mt-4">
            <Button className="w-full rounded-full" disabled={busy} onClick={signIn}>
              {t("auth.signIn")}
            </Button>
          </TabsContent>
          <TabsContent value="signup" className="mt-4">
            <Button className="w-full rounded-full" disabled={busy} onClick={signUp}>
              {t("auth.signUp")}
            </Button>
            <p className="mt-2 text-xs text-muted-foreground">{t("auth.firstAdmin")}</p>
          </TabsContent>
        </Tabs>

        <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
          <span className="h-px flex-1 bg-border" /> {t("auth.or")} <span className="h-px flex-1 bg-border" />
        </div>

        <Button variant="secondary" className="w-full rounded-full" onClick={google}>
          {t("auth.google")}
        </Button>
      </div>

      <Link to="/" className="mt-6 text-center text-sm text-muted-foreground hover:text-foreground">
        ← {"MY-\u2060FRIENDS.NET"}
      </Link>
    </div>
  );
}
