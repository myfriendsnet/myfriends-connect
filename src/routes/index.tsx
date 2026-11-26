import { createFileRoute, Link } from "@tanstack/react-router";
import { Globe2, Languages, ShieldOff, WifiOff, EyeOff, KeyRound, ArrowRight, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import heroNetwork from "@/assets/hero-network.jpg";
import heroHoverVideo from "@/assets/hero-hover.mp4";
import heroFullscreenVideo from "@/assets/hero-fullscreen.mp4";
import { Button } from "@/components/ui/button";
import { ORIGINAL_MANIFESTO, useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "MY-FRIENDS.NET — Сеть без границ | Serverless social network" },
      {
        name: "description",
        content:
          "MY-FRIENDS.NET is a peer-to-peer social network without servers, control or advertising. Join a living mesh of friends in 30 languages.",
      },
      { property: "og:title", content: "MY-FRIENDS.NET — A network without borders" },
      {
        property: "og:description",
        content: "No servers, no control, no ads. A social network owned by the people in it.",
      },
    ],
  }),
  component: Landing,
});

function Landing() {
  const { t } = useI18n();
  const [original, setOriginal] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullscreen]);

  const features = [
    { icon: ShieldOff, k: "f1" },
    { icon: EyeOff, k: "f2" },
    { icon: Globe2, k: "f3" },
    { icon: KeyRound, k: "f4" },
    { icon: WifiOff, k: "f5" },
    { icon: Languages, k: "f6" },
  ];

  return (
    <div className="px-4 sm:px-6">
      <section className="mx-auto grid max-w-6xl items-center gap-10 pt-14 pb-8 lg:grid-cols-[1.05fr_1fr] lg:pt-24">
        <div>
          <span className="glass-panel inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold text-primary">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" /> {t("hero.badge")}
          </span>

          <h1 className="mt-5 font-display text-[2.6rem] leading-[1.02] font-extrabold sm:text-6xl">
            <span className="text-gradient-brand">{original ? "MY-\u2060FRIENDS.NET." : t("hero.brand")}</span>
            <br />
            {original ? (
              <span className="text-foreground">
                Сеть без границ.
                <br />
                <span className="text-muted-foreground">Без серверов, без контроля, без рекламы.</span>
              </span>
            ) : (
              <span className="text-foreground">
                {t("hero.line1")}
                <br />
                <span className="text-muted-foreground">{t("hero.line2")}</span>
              </span>
            )}
          </h1>

          <button
            onClick={() => setOriginal((v) => !v)}
            className="mt-4 text-xs font-semibold text-primary underline-offset-4 hover:underline"
            title={ORIGINAL_MANIFESTO}
          >
            {original ? t("lang.showTranslation") : t("lang.toggle")}
          </button>

          <p className="mt-5 max-w-lg text-base text-muted-foreground">{t("hero.sub")}</p>

          <div className="mt-7 flex flex-wrap gap-3">
            <Button asChild size="lg" className="rounded-full px-6 lift">
              <Link to="/dashboard">
                {t("hero.cta")} <ArrowRight className="ml-1.5 h-4 w-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="secondary" className="rounded-full px-6 lift">
              <Link to="/download">{t("hero.cta2")}</Link>
            </Button>
          </div>

          <dl className="mt-10 flex gap-8">
            {[
              { v: "1.2M", k: "hero.stat1" },
              { v: "184", k: "hero.stat2" },
              { v: "0", k: "hero.stat3" },
            ].map((s) => (
              <div key={s.k}>
                <dt className="font-display text-2xl font-extrabold text-foreground">{s.v}</dt>
                <dd className="text-xs text-muted-foreground">{t(s.k)}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div
          className="glass-panel group cursor-pointer rounded-[2rem] p-3 lift"
          onClick={() => {
            videoRef.current?.pause();
            setFullscreen(true);
          }}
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
              src={heroNetwork}
              width={1280}
              height={1024}
              alt="Smiling young people in circular avatar frames connected by flowing threads into a web of friendship"
              className="w-full"
            />
            <video
              ref={videoRef}
              src={heroHoverVideo}
              muted
              loop
              playsInline
              preload="metadata"
              className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100"
            />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl pt-16">
        <h2 className="font-display text-3xl font-extrabold sm:text-4xl">{t("features.title")}</h2>
        <p className="mt-2 max-w-xl text-muted-foreground">{t("features.sub")}</p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ icon: Icon, k }) => (
            <article key={k} className="glass-panel rounded-3xl p-6 lift">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-secondary text-primary">
                <Icon className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-lg font-bold">{t(`${k}.title`)}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{t(`${k}.body`)}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto mt-20 max-w-6xl">
        <div className="glass-panel flex flex-col items-center gap-4 rounded-[2rem] px-6 py-14 text-center">
          <h2 className="max-w-2xl font-display text-3xl font-extrabold sm:text-4xl">
            {t("hero.line1")} <span className="text-gradient-brand">{t("hero.line2")}</span>
          </h2>
          <Button asChild size="lg" className="mt-2 rounded-full px-7 lift">
            <Link to="/download">{t("hero.cta2")}</Link>
          </Button>
        </div>
      </section>

      {fullscreen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/95"
          onClick={() => setFullscreen(false)}
        >
          <button
            aria-label="Close video"
            className="absolute right-4 top-4 z-10 grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
            onClick={() => setFullscreen(false)}
          >
            <X className="h-5 w-5" />
          </button>
          <video
            src={heroFullscreenVideo}
            autoPlay
            controls
            playsInline
            className="h-full w-full object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
