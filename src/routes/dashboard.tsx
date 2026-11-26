import { createFileRoute } from "@tanstack/react-router";
import { Heart, MessageCircle, Repeat2, Bookmark, Hash, Image, Radio } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { POSTS, USERS } from "@/lib/mock-data";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [
      { title: "Your feed — MY-FRIENDS.NET" },
      {
        name: "description",
        content: "A serverless social feed: posts relayed directly between peers, with no ads.",
      },
      { property: "og:title", content: "Your MY-FRIENDS.NET feed" },
      { property: "og:description", content: "Posts relayed peer to peer. No ads, no ranking games." },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { t } = useI18n();
  const me = USERS[0];

  return (
    <div className="mx-auto grid max-w-6xl gap-5 px-4 pt-8 sm:px-6 lg:grid-cols-[240px_minmax(0,1fr)_280px]">
      <aside className="glass-panel h-fit rounded-3xl p-5 lg:sticky lg:top-24">
        <div className="flex items-center gap-3">
          <Avatar className="h-11 w-11">
            <AvatarImage src={me.avatar} alt={me.name} />
            <AvatarFallback>SM</AvatarFallback>
          </Avatar>
          <div>
            <p className="text-sm font-bold">{me.name}</p>
            <p className="text-xs text-muted-foreground">{me.handle}</p>
          </div>
        </div>
        <div className="mt-5 space-y-1 text-sm">
          {[t("dash.feed"), t("dash.friends"), t("dash.messages"), t("dash.media"), t("dash.settings")].map((i, idx) => (
            <button
              key={i}
              className={`w-full rounded-2xl px-3 py-2 text-left font-medium transition-colors hover:bg-secondary ${idx === 0 ? "bg-secondary text-foreground" : "text-muted-foreground"}`}
            >
              {i}
            </button>
          ))}
        </div>
        <div className="mt-5 rounded-2xl bg-secondary/70 p-3 text-xs text-muted-foreground">
          <p className="flex items-center gap-1.5 font-semibold text-foreground">
            <Radio className="h-3.5 w-3.5 text-accent" /> {t("dash.meshHealthy")}
          </p>
          <p className="mt-1">{t("dash.meshPeers")}</p>
        </div>
      </aside>

      <section className="space-y-4">
        <div className="glass-panel rounded-3xl p-5">
          <div className="flex gap-3">
            <Avatar className="h-10 w-10">
              <AvatarImage src={me.avatar} alt={me.name} />
              <AvatarFallback>SM</AvatarFallback>
            </Avatar>
            <Textarea
              placeholder={t("dash.compose")}
              className="min-h-[70px] resize-none rounded-2xl border-none bg-secondary/60"
            />
          </div>
          <div className="mt-3 flex items-center justify-between">
            <div className="flex gap-1 text-muted-foreground">
              <Button variant="ghost" size="icon" className="rounded-full">
                <Image className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" className="rounded-full">
                <Hash className="h-4 w-4" />
              </Button>
            </div>
            <Button className="rounded-full px-5">{t("dash.post")}</Button>
          </div>
        </div>

        {POSTS.map((p) => (
          <article key={p.id} className="glass-panel rounded-3xl p-5 lift">
            <header className="flex items-center gap-3">
              <Avatar className="h-10 w-10">
                <AvatarImage src={p.author.avatar} alt={p.author.name} />
                <AvatarFallback>{p.author.name[0]}</AvatarFallback>
              </Avatar>
              <div>
                <p className="text-sm font-bold">{p.author.name}</p>
                <p className="text-xs text-muted-foreground">
                  {p.author.handle} · {p.time} · {p.author.country}
                </p>
              </div>
            </header>
            <p className="mt-3 text-[0.95rem] leading-relaxed">{p.text}</p>
            <footer className="mt-4 flex items-center gap-6 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5 hover:text-primary">
                <Heart className="h-4 w-4" /> {p.likes}
              </span>
              <span className="flex items-center gap-1.5 hover:text-primary">
                <MessageCircle className="h-4 w-4" /> {p.comments}
              </span>
              <span className="flex items-center gap-1.5 hover:text-primary">
                <Repeat2 className="h-4 w-4" /> {p.relays}
              </span>
              <Bookmark className="ml-auto h-4 w-4 hover:text-primary" />
            </footer>
          </article>
        ))}
      </section>

      <aside className="space-y-4 lg:sticky lg:top-24 lg:h-fit">
        <div className="glass-panel rounded-3xl p-5">
          <p className="text-sm font-bold">{t("dash.trends")}</p>
          <ul className="mt-3 space-y-3 text-sm">
            {[
              { tag: "#offlinemesh", n: "12.4k relays" },
              { tag: "#noads", n: "8.1k relays" },
              { tag: "#translators", n: "6.7k relays" },
              { tag: "#photowalk", n: "3.2k relays" },
            ].map((x) => (
              <li key={x.tag}>
                <p className="font-semibold text-primary">{x.tag}</p>
                <p className="text-xs text-muted-foreground">{x.n}</p>
              </li>
            ))}
          </ul>
        </div>

        <div className="glass-panel rounded-3xl p-5">
          <p className="text-sm font-bold">{t("dash.suggested")}</p>
          <ul className="mt-3 space-y-3">
            {USERS.slice(1, 5).map((u) => (
              <li key={u.id} className="flex items-center gap-3">
                <Avatar className="h-9 w-9">
                  <AvatarImage src={u.avatar} alt={u.name} />
                  <AvatarFallback>{u.name[0]}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{u.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{u.peers} {t("dash.peersLabel")}</p>
                </div>
                <Button size="sm" variant="secondary" className="rounded-full text-xs">
                  {t("dash.connect")}
                </Button>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}
