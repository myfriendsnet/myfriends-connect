import { useRef } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Apple, Monitor, Smartphone, Download, ShieldCheck, Zap, Feather } from "lucide-react";

import downloadHero from "@/assets/download-hero.jpg";
import downloadHoverVideo from "@/assets/download-hover.mp4";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/download")({
  head: () => ({
    meta: [
      { title: "Download MY-FRIENDS.NET — iOS, Android, Desktop" },
      {
        name: "description",
        content:
          "Get the MY-FRIENDS.NET peer-to-peer app for iPhone, Android, direct APK, macOS, Windows and Linux. Free, no account required.",
      },
      { property: "og:title", content: "Download MY-FRIENDS.NET" },
      {
        property: "og:description",
        content: "One identity, every device. Free forever, no account required.",
      },
    ],
  }),
  component: DownloadPage,
});

function StoreBadge({
  icon: Icon,
  top,
  bottom,
}: {
  icon: typeof Apple;
  top: string;
  bottom: string;
}) {
  return (
    <button className="glass-panel lift flex items-center gap-3 rounded-2xl px-5 py-3 text-left">
      <Icon className="h-7 w-7 text-primary" />
      <span>
        <span className="block text-[0.65rem] uppercase tracking-wider text-muted-foreground">
          {top}
        </span>
        <span className="block font-display text-base font-bold">{bottom}</span>
      </span>
    </button>
  );
}

function DownloadPage() {
  const { t } = useI18n();
  const videoRef = useRef<HTMLVideoElement>(null);

  return (
    <div className="px-4 sm:px-6">
      <section className="mx-auto grid max-w-6xl items-center gap-10 pt-14 lg:grid-cols-2 lg:pt-20">
        <div>
          <h1 className="font-display text-4xl font-extrabold sm:text-5xl">
            {t("download.title")}
          </h1>
          <p className="mt-3 max-w-md text-muted-foreground">{t("download.sub")}</p>

          <div className="mt-8 flex flex-wrap gap-3">
            <StoreBadge icon={Apple} top={t("download.ios")} bottom="App Store" />
            <StoreBadge icon={Smartphone} top={t("download.android")} bottom="Google Play" />
            <StoreBadge icon={Download} top="Android" bottom={t("download.apk")} />
          </div>

          <div className="mt-8">
            <p className="text-sm font-semibold">{t("download.desktop")}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {[t("download.mac"), t("download.win"), t("download.linux")].map((os) => (
                <Button key={os} variant="secondary" className="rounded-full">
                  <Monitor className="mr-2 h-4 w-4" /> {os}
                </Button>
              ))}
            </div>
            <p className="mt-4 text-xs text-muted-foreground">
              {t("download.meta")}
            </p>
          </div>
        </div>

        <div
          className="glass-panel group rounded-[2rem] p-3 lift"
          onMouseEnter={() => {
            const video = videoRef.current;
            if (video) {
              video.currentTime = 0;
              void video.play();
            }
          }}
          onMouseLeave={() => videoRef.current?.pause()}
        >
          <div className="relative overflow-hidden rounded-[1.6rem]">
            <img
              src={downloadHero}
              width={1920}
              height={1080}
              loading="lazy"
              alt="MY-FRIENDS.NET app shown on smartphones with chats and conversation screens"
              className="w-full"
            />
            <video
              ref={videoRef}
              src={downloadHoverVideo}
              muted
              loop
              playsInline
              preload="metadata"
              className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100"
            />
          </div>
        </div>
      </section>

      <section className="mx-auto mt-16 max-w-6xl">
        <h2 className="font-display text-2xl font-extrabold">{t("download.highlights")}</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: ShieldCheck, title: t("download.h1.title"), body: t("download.h1.body") },
            { icon: Zap, title: t("download.h2.title"), body: t("download.h2.body") },
            { icon: Feather, title: t("download.h3.title"), body: t("download.h3.body") },
            { icon: Smartphone, title: t("download.h4.title"), body: t("download.h4.body") },
          ].map((f) => (
            <article key={f.title} className="glass-panel rounded-3xl p-6 lift">
              <f.icon className="h-6 w-6 text-primary" />
              <h3 className="mt-4 font-bold">{f.title}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{f.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto mt-16 max-w-6xl">
        <div className="glass-panel grid gap-6 rounded-[2rem] p-8 sm:grid-cols-3">
          {[
            { v: "4.9★", l: t("download.s1") },
            { v: "2.1M+", l: t("download.s2") },
            { v: "0", l: t("download.s3") },
          ].map((s) => (
            <div key={s.l} className="text-center">
              <p className="font-display text-3xl font-extrabold text-gradient-brand">{s.v}</p>
              <p className="mt-1 text-sm text-muted-foreground">{s.l}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
