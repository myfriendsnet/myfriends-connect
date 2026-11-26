import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Search, ShieldAlert, Users2, Activity, Server, Ban, Eye, RotateCcw } from "lucide-react";
import { toast } from "sonner";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ADMIN_LOGS, GROWTH, NODE_ACTIVITY, REGIONS, USERS } from "@/lib/mock-data";
import { useI18n } from "@/lib/i18n";
import { DevicesPanel } from "@/components/admin/DevicesPanel";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Admin control center — MY-FRIENDS.NET" },
      {
        name: "description",
        content:
          "Manage users, review network analytics and configure the MY-FRIENDS.NET platform from one control center.",
      },
      { property: "og:title", content: "MY-FRIENDS.NET admin control center" },
      { property: "og:description", content: "Users, analytics and site configuration in one place." },
    ],
  }),
  component: AdminPage,
});

const PAGE_SIZE = 6;
const PIE_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)"];

function StatCard({ icon: Icon, label, value, delta }: { icon: typeof Users2; label: string; value: string; delta: string }) {
  return (
    <div className="glass-panel rounded-3xl p-5 lift">
      <div className="flex items-center justify-between">
        <span className="grid h-10 w-10 place-items-center rounded-2xl bg-secondary text-primary">
          <Icon className="h-5 w-5" />
        </span>
        <span className="text-xs font-semibold text-accent-foreground">{delta}</span>
      </div>
      <p className="mt-4 font-display text-2xl font-extrabold">{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

function AdminPage() {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [suspended, setSuspended] = useState<Record<string, boolean>>({});

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return USERS.filter(
      (u) =>
        !q ||
        u.name.toLowerCase().includes(q) ||
        u.handle.toLowerCase().includes(q) ||
        u.country.toLowerCase().includes(q),
    );
  }, [query]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const rows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  return (
    <div className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-extrabold sm:text-4xl">{t("admin.title")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("admin.signedInAs")}{" "}
            <span className="font-semibold text-foreground">admin.root</span> ·{" "}
            {t("admin.demoEnv")}
          </p>
        </div>
        <Badge className="rounded-full bg-accent text-accent-foreground">{t("admin.nominal")}</Badge>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={Users2} label={t("admin.stat1")} value="1,284,402" delta="+8.4%" />
        <StatCard icon={Activity} label={t("admin.stat2")} value="391,118" delta="+2.1%" />
        <StatCard icon={Server} label={t("admin.stat3")} value="0" delta={t("admin.byDesign")} />
        <StatCard icon={ShieldAlert} label={t("admin.stat4")} value="27" delta="-12%" />
      </div>

      <Tabs defaultValue="users" className="mt-8">
        <TabsList className="glass-panel h-auto rounded-full p-1">
          <TabsTrigger value="users" className="rounded-full px-4 py-2">
            {t("admin.users")}
          </TabsTrigger>
          <TabsTrigger value="devices" className="rounded-full px-4 py-2">
            Устройства
          </TabsTrigger>
          <TabsTrigger value="analytics" className="rounded-full px-4 py-2">
            {t("admin.analytics")}
          </TabsTrigger>
          <TabsTrigger value="config" className="rounded-full px-4 py-2">
            {t("admin.config")}
          </TabsTrigger>
          <TabsTrigger value="logs" className="rounded-full px-4 py-2">
            {t("admin.logs")}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="users" className="mt-5">
          <div className="glass-panel rounded-3xl p-5">
            <div className="relative max-w-sm">
              <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder={t("admin.search")}
                className="rounded-full pl-9"
              />
            </div>

            <div className="mt-4 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("admin.colUser")}</TableHead>
                    <TableHead>{t("admin.colCountry")}</TableHead>
                    <TableHead>{t("admin.colPeers")}</TableHead>
                    <TableHead>{t("admin.colJoined")}</TableHead>
                    <TableHead>{t("admin.colStatus")}</TableHead>
                    <TableHead className="text-right">{t("admin.colActions")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((u) => {
                    const isSuspended = suspended[u.id] ?? u.status === "suspended";
                    return (
                      <TableRow key={u.id}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <Avatar className="h-9 w-9">
                              <AvatarImage src={u.avatar} alt={u.name} />
                              <AvatarFallback>{u.name[0]}</AvatarFallback>
                            </Avatar>
                            <div>
                              <p className="text-sm font-semibold">{u.name}</p>
                              <p className="text-xs text-muted-foreground">{u.handle}</p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-sm">{u.country}</TableCell>
                        <TableCell className="text-sm">{u.peers}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{u.joined}</TableCell>
                        <TableCell>
                          <Badge
                            variant={isSuspended ? "destructive" : "secondary"}
                            className="rounded-full capitalize"
                          >
                            {isSuspended ? t("admin.statusSuspended") : t("admin.statusActive")}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="rounded-full"
                            onClick={() => toast(`${t("admin.toastViewing")} ${u.name}`)}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="rounded-full"
                            onClick={() => {
                              setSuspended((s) => ({ ...s, [u.id]: !isSuspended }));
                              toast(
                                isSuspended
                                  ? `${u.name} — ${t("admin.toastRestored")}`
                                  : `${u.name} — ${t("admin.toastSuspended")}`,
                              );
                            }}
                          >
                            {isSuspended ? (
                              <RotateCcw className="h-4 w-4" />
                            ) : (
                              <Ban className="h-4 w-4 text-destructive" />
                            )}
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            <div className="mt-4 flex items-center justify-between text-sm">
              <p className="text-muted-foreground">
                {filtered.length} {t("admin.usersCount")} · {t("admin.page")} {current}{" "}
                {t("admin.of")} {pages}
              </p>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  className="rounded-full"
                  disabled={current <= 1}
                  onClick={() => setPage(current - 1)}
                >
                  {t("admin.prev")}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  className="rounded-full"
                  disabled={current >= pages}
                  onClick={() => setPage(current + 1)}
                >
                  {t("admin.next")}
                </Button>
              </div>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="devices" className="mt-5">
          <DevicesPanel />
        </TabsContent>

        <TabsContent value="analytics" className="mt-5 space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="glass-panel rounded-3xl p-5">
              <p className="font-bold">{t("admin.chartGrowth")}</p>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={GROWTH}>
                    <defs>
                      <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.5} />
                        <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="month" stroke="var(--muted-foreground)" fontSize={12} />
                    <YAxis stroke="var(--muted-foreground)" fontSize={12} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="users"
                      stroke="var(--chart-1)"
                      fill="url(#g1)"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="glass-panel rounded-3xl p-5">
              <p className="font-bold">{t("admin.chartNodes")}</p>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={NODE_ACTIVITY}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="hour" stroke="var(--muted-foreground)" fontSize={12} />
                    <YAxis stroke="var(--muted-foreground)" fontSize={12} />
                    <Tooltip />
                    <Bar dataKey="nodes" fill="var(--chart-2)" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="glass-panel rounded-3xl p-5">
              <p className="font-bold">{t("admin.chartPeers")}</p>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={GROWTH}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="month" stroke="var(--muted-foreground)" fontSize={12} />
                    <YAxis stroke="var(--muted-foreground)" fontSize={12} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="peers"
                      stroke="var(--chart-3)"
                      fill="var(--chart-3)"
                      fillOpacity={0.15}
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="glass-panel rounded-3xl p-5">
              <p className="font-bold">{t("admin.chartRegions")}</p>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={REGIONS} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90}>
                      {REGIONS.map((r, i) => (
                        <Cell key={r.name} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Legend />
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="config" className="mt-5">
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="glass-panel rounded-3xl p-5">
              <p className="font-bold">{t("admin.flags")}</p>
              <div className="mt-4 space-y-4">
                {[
                  { id: "mesh", label: t("admin.flag1"), on: true },
                  { id: "stories", label: t("admin.flag2"), on: false },
                  { id: "calls", label: t("admin.flag3"), on: true },
                  { id: "relay", label: t("admin.flag4"), on: true },
                ].map((f) => (
                  <div key={f.id} className="flex items-center justify-between">
                    <Label htmlFor={f.id} className="text-sm font-medium">
                      {f.label}
                    </Label>
                    <Switch
                      id={f.id}
                      defaultChecked={f.on}
                      onCheckedChange={(v) => toast(`${f.label}: ${v ? t("admin.enabled") : t("admin.disabled")}`)}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="glass-panel rounded-3xl p-5">
              <p className="font-bold">{t("admin.moderation")}</p>
              <div className="mt-4 space-y-4">
                {[
                  { id: "spam", label: t("admin.mod1"), on: true },
                  { id: "media", label: t("admin.mod2"), on: true },
                  { id: "reports", label: t("admin.mod3"), on: true },
                  { id: "shadow", label: t("admin.mod4"), on: false },
                ].map((f) => (
                  <div key={f.id} className="flex items-center justify-between">
                    <Label htmlFor={f.id} className="text-sm font-medium">
                      {f.label}
                    </Label>
                    <Switch id={f.id} defaultChecked={f.on} />
                  </div>
                ))}
              </div>
            </div>

            <div className="glass-panel rounded-3xl p-5">
              <p className="font-bold">{t("admin.langs")}</p>
              <p className="mt-1 text-xs text-muted-foreground">{t("admin.langsSub")}</p>
              <div className="mt-4 space-y-3">
                {[
                  { l: "Tamil (ta-IN)", s: t("admin.published") },
                  { l: "Swahili (sw-KE)", s: t("admin.published") },
                  { l: "Breton (br-FR)", s: t("admin.inReview") },
                  { l: "Icelandic (is-IS)", s: t("admin.inReview") },
                ].map((x) => (
                  <div key={x.l} className="flex items-center justify-between text-sm">
                    <span>{x.l}</span>
                    <Badge variant="secondary" className="rounded-full">
                      {x.s}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>

            <div className="glass-panel rounded-3xl p-5">
              <p className="font-bold">{t("admin.notification")}</p>
              <Input
                className="mt-4 rounded-2xl"
                key={t("admin.notificationText")}
                defaultValue={t("admin.notificationText")}
              />
              <div className="mt-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Switch id="broadcast" defaultChecked />
                  <Label htmlFor="broadcast" className="text-sm">
                    {t("admin.broadcast")}
                  </Label>
                </div>
                <Button className="rounded-full" onClick={() => toast(t("admin.toastQueued"))}>
                  {t("admin.send")}
                </Button>
              </div>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="logs" className="mt-5">
          <div className="glass-panel rounded-3xl p-5">
            <ul className="divide-y divide-border text-sm">
              {ADMIN_LOGS.map((l) => (
                <li key={l.id} className="flex flex-wrap items-center gap-3 py-3">
                  <span className="w-12 text-xs text-muted-foreground">{l.time}</span>
                  <Badge
                    variant={l.level === "warn" ? "destructive" : "secondary"}
                    className="rounded-full text-[0.65rem] uppercase"
                  >
                    {l.level}
                  </Badge>
                  <span className="font-medium">{l.action}</span>
                  <span className="text-muted-foreground">{l.target}</span>
                  <span className="ml-auto text-xs text-muted-foreground">{l.actor}</span>
                </li>
              ))}
            </ul>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
