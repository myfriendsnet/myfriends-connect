import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Check, ChevronDown, Globe, Menu, Shield, User, LogOut } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import appIcon from "@/assets/app-icon.png";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/use-session";
import { useSiteSettings } from "@/lib/site-settings";


import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { LANGUAGES, useI18n, brandNoBreak } from "@/lib/i18n";
import { cn } from "@/lib/utils";

function LanguagePicker() {
  const { lang, setLang, t } = useI18n();
  const current = LANGUAGES.find((l) => l.code === lang) ?? LANGUAGES[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-1.5 rounded-full px-3">
          <Globe className="h-4 w-4" />
          <span className="hidden sm:inline">{current.native}</span>
          <ChevronDown className="h-3.5 w-3.5 opacity-60" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60 rounded-2xl p-1">
        <DropdownMenuLabel className="text-xs uppercase tracking-wide text-muted-foreground">
          {t("nav.language")} · 30
        </DropdownMenuLabel>
        <ScrollArea className="h-80">
          {LANGUAGES.map((l) => (
            <DropdownMenuItem
              key={l.code}
              onSelect={() => setLang(l.code)}
              className="cursor-pointer rounded-xl"
            >
              <span className="mr-2">{l.flag}</span>
              <span className="flex-1">{l.native}</span>
              <span className="text-xs text-muted-foreground">{l.name}</span>
              {l.code === lang && <Check className="ml-2 h-4 w-4 text-primary" />}
            </DropdownMenuItem>
          ))}
        </ScrollArea>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function SiteHeader() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const { session, isAdmin, email, displayName } = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    toast.success(t("auth.signedOut"));
    void navigate({ to: "/", replace: true });
  };


  const links = [
    { to: "/", label: "MY-\u2060FRIENDS.NET" },
    { to: "/download", label: t("nav.download") },
    { to: "/dashboard", label: t("nav.dashboard") },
  ] as const;

  return (
    <header className="sticky top-0 z-40 px-3 pt-3 sm:px-6">
      <div className="glass-panel mx-auto flex max-w-6xl items-center gap-2 rounded-full px-3 py-2 sm:px-5">
        <Link to="/" className="flex items-center gap-2 pr-2">
          <img
            src={appIcon}
            alt="MY-FRIENDS.NET logo"
            className="h-7 w-7 rounded-full object-cover sm:h-8 sm:w-8"
          />
          <span className="font-display text-sm font-extrabold tracking-tight sm:text-base">{"MY-\u2060FRIENDS.NET"}</span>
        </Link>

        <nav className="ml-2 hidden items-center gap-1 md:flex">
          {links.slice(1).map((l) => (
            <Link
              key={l.to}
              to={l.to}
              className="rounded-full px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              activeProps={{ className: "bg-secondary text-foreground" }}
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1.5">
          <LanguagePicker />
          {session ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="hidden rounded-full sm:inline-flex">
                  {displayName ?? email ?? t("nav.profile")}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 rounded-2xl">
                <DropdownMenuLabel className="truncate">{email}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild className="cursor-pointer rounded-xl">
                  <Link to="/dashboard">
                    <User className="mr-2 h-4 w-4" /> {t("nav.dashboard")}
                  </Link>
                </DropdownMenuItem>
                {isAdmin && (
                  <DropdownMenuItem asChild className="cursor-pointer rounded-xl">
                    <Link to="/admin">
                      <Shield className="mr-2 h-4 w-4" /> {t("nav.admin")}
                    </Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem className="cursor-pointer rounded-xl" onSelect={() => void signOut()}>
                  <LogOut className="mr-2 h-4 w-4" /> {t("nav.logout")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button asChild size="sm" className="rounded-full px-4">
              <Link to="/auth">{t("nav.login")}</Link>
            </Button>
          )}

          <Button
            variant="ghost"
            size="icon"
            className="rounded-full md:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-label={t("nav.menu")}
          >
            <Menu className="h-5 w-5" />
          </Button>
        </div>
      </div>

      <div
        className={cn(
          "glass-panel mx-auto mt-2 max-w-6xl overflow-hidden rounded-3xl px-3 md:hidden",
          open ? "block py-2" : "hidden",
        )}
      >
        {[...links.slice(1), ...(isAdmin ? [{ to: "/admin", label: t("nav.admin") } as const] : [])].map((l) => (
          <Link
            key={l.to}
            to={l.to}
            onClick={() => setOpen(false)}
            className="block rounded-2xl px-3 py-2 text-sm font-medium hover:bg-secondary"
          >
            {l.label}
          </Link>
        ))}
      </div>
    </header>
  );
}

export function SiteAnnouncement() {
  const { settings } = useSiteSettings();
  const enabled = settings["announcement_enabled"] === true;
  const text = typeof settings["announcement_text"] === "string" ? settings["announcement_text"] : "";
  if (!enabled || !text) return null;
  return (
    <div className="px-3 pt-3 sm:px-6">
      <div className="glass-panel mx-auto max-w-6xl rounded-2xl px-4 py-2 text-center text-sm font-medium">
        {brandNoBreak(text)}
      </div>
    </div>
  );
}

export function SiteFooter() {

  const { t } = useI18n();
  return (
    <footer className="mt-24 px-4 pb-10 sm:px-6">
      <div className="glass-panel mx-auto max-w-6xl rounded-3xl px-6 py-10">
        <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
          <div className="max-w-sm">
            <div className="flex items-center gap-3">
              <img
                src={appIcon}
                alt="MY-FRIENDS.NET logo"
                className="h-10 w-10 rounded-full object-cover"
              />
              <p className="font-display text-2xl font-extrabold">{"MY-\u2060FRIENDS.NET."}</p>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">{t("hero.sub")}</p>
          </div>
          <div className="grid grid-cols-2 gap-8 text-sm sm:grid-cols-3">
            <div className="space-y-2">
              <p className="font-semibold">{t("footer.network")}</p>
              <Link to="/download" className="block text-muted-foreground hover:text-foreground">
                {t("nav.download")}
              </Link>
              <Link to="/dashboard" className="block text-muted-foreground hover:text-foreground">
                {t("nav.dashboard")}
              </Link>
              <Link to="/admin" className="block text-muted-foreground hover:text-foreground">
                {t("nav.admin")}
              </Link>
            </div>
            <div className="space-y-2">
              <p className="font-semibold">{t("footer.protocol")}</p>
              <p className="text-muted-foreground">{t("footer.whitepaper")}</p>
              <p className="text-muted-foreground">{t("footer.spec")}</p>
              <p className="text-muted-foreground">{t("footer.source")}</p>
            </div>
            <div className="space-y-2">
              <p className="font-semibold">{t("footer.community")}</p>
              <p className="text-muted-foreground">{t("footer.translators")}</p>
              <p className="text-muted-foreground">{t("footer.relays")}</p>
              <p className="text-muted-foreground">{t("footer.contact")}</p>
            </div>
          </div>
        </div>
        <div className="mt-8 border-t border-border pt-6 text-xs text-muted-foreground">
          © {new Date().getFullYear()} {"MY-\u2060FRIENDS.NET"} · {t("footer.rights")}
        </div>
      </div>
    </footer>
  );
}
