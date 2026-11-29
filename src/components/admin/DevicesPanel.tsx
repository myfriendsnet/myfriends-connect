import { useCallback, useEffect, useState } from "react";
import { Ban, CalendarClock, Monitor, RefreshCw, RotateCcw, Search, ShieldOff, Smartphone, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  adminAddBlacklist,
  adminBlockDevice,
  adminDeviceStats,
  adminListBlacklist,
  adminListDevices,
  adminRemoveBlacklist,
  adminSetDeviceLicense,
  adminUnblockDevice,
} from "@/lib/devices.functions";

type Device = Awaited<ReturnType<typeof adminListDevices>>["devices"][number];
type BlRow = Awaited<ReturnType<typeof adminListBlacklist>>[number];
type Stats = Awaited<ReturnType<typeof adminDeviceStats>>;
type Filter = "all" | "trial" | "full" | "expired" | "blocked";

const PAGE_SIZE = 10;
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "Все" },
  { id: "trial", label: "Пробный период" },
  { id: "expired", label: "Истёк" },
  { id: "full", label: "Полная" },
  { id: "blocked", label: "Заблокированы" },
];

const fmtDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("ru-RU") : "—");
const fmtDateTime = (iso: string | null) => (iso ? new Date(iso).toLocaleString("ru-RU") : "—");
const short = (s: string, n = 10) => (s.length > n * 2 + 1 ? `${s.slice(0, n)}…${s.slice(-n)}` : s);
const errMsg = (e: unknown) => (e instanceof Error ? e.message : "Ошибка");

function licenseBadge(d: Device) {
  if (d.status === "blocked") return <Badge variant="destructive" className="rounded-full">Заблокировано</Badge>;
  if (d.license_type === "full") return <Badge className="rounded-full bg-accent text-accent-foreground">Полная · бессрочно</Badge>;
  const exp = d.license_expires_at ? new Date(d.license_expires_at).getTime() : 0;
  if (exp <= Date.now()) return <Badge variant="destructive" className="rounded-full">Истёк {fmtDate(d.license_expires_at)}</Badge>;
  const days = Math.ceil((exp - Date.now()) / 86_400_000);
  return (
    <Badge variant="secondary" className="rounded-full">
      Пробная до {fmtDate(d.license_expires_at)} · {days} дн.
    </Badge>
  );
}

export function DevicesPanel() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [devices, setDevices] = useState<Device[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [loading, setLoading] = useState(false);
  const [denied, setDenied] = useState(false);

  const [blacklist, setBlacklist] = useState<BlRow[]>([]);
  const [blKind, setBlKind] = useState<"device_id" | "serial" | "public_key">("device_id");
  const [blValue, setBlValue] = useState("");
  const [blReason, setBlReason] = useState("");

  const [editing, setEditing] = useState<Device | null>(null);
  const [dateValue, setDateValue] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [list, st, bl] = await Promise.all([
        adminListDevices({ data: { query, filter, page, pageSize: PAGE_SIZE } }),
        adminDeviceStats(),
        adminListBlacklist(),
      ]);
      setDevices(list.devices);
      setTotal(list.total);
      setStats(st);
      setBlacklist(bl);
      setDenied(false);
    } catch (e) {
      if (errMsg(e).includes("Forbidden")) setDenied(true);
      else toast.error(errMsg(e));
    } finally {
      setLoading(false);
    }
  }, [query, filter, page]);

  useEffect(() => {
    const id = setTimeout(() => void load(), query ? 300 : 0); // небольшая задержка при наборе в поиске
    return () => clearTimeout(id);
  }, [load, query]);

  const act = async (fn: () => Promise<unknown>, okText: string) => {
    try {
      await fn();
      toast.success(okText);
      await load();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  if (denied) {
    return (
      <div className="glass-panel rounded-3xl p-6 text-sm text-muted-foreground">
        Нет доступа: раздел «Устройства» доступен только администраторам.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          ["Всего устройств", stats?.total],
          ["Пробный период", stats?.trialActive],
          ["Истёк", stats?.expired],
          ["Полная лицензия", stats?.full],
          ["Заблокировано", stats?.blocked],
          ["Новых за 7 дней", stats?.newWeek],
        ].map(([label, value]) => (
          <div key={label as string} className="glass-panel rounded-2xl p-4">
            <p className="font-display text-2xl font-extrabold">{value ?? "—"}</p>
            <p className="text-xs text-muted-foreground">{label}</p>
          </div>
        ))}
      </div>

      <div className="glass-panel rounded-3xl p-5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-60 flex-1 sm:max-w-sm">
            <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Поиск: идентификатор, серийный номер, ключ, модель"
              className="rounded-full pl-9"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {FILTERS.map((f) => (
              <Button
                key={f.id}
                size="sm"
                variant={filter === f.id ? "default" : "outline"}
                className="rounded-full"
                onClick={() => {
                  setFilter(f.id);
                  setPage(1);
                }}
              >
                {f.label}
              </Button>
            ))}
          </div>
          <Button size="sm" variant="ghost" className="rounded-full" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>

        <div className="mt-4 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Устройство</TableHead>
                <TableHead>Версия</TableHead>
                <TableHead>Публичный ключ</TableHead>
                <TableHead>Лицензия</TableHead>
                <TableHead>Был в сети</TableHead>
                <TableHead className="text-right">Действия</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {devices.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-sm text-muted-foreground">
                    {loading ? "Загрузка…" : "Устройств пока нет"}
                  </TableCell>
                </TableRow>
              )}
              {devices.map((d) => (
                <TableRow key={d.id}>
                  <TableCell>
                    <div className="flex items-start gap-2">
                      {d.platform === "windows" ? (
                        <Monitor className="mt-0.5 h-4 w-4 text-muted-foreground" />
                      ) : (
                        <Smartphone className="mt-0.5 h-4 w-4 text-muted-foreground" />
                      )}
                      <div>
                        <p className="text-sm font-semibold">
                          {d.device_model ?? (d.platform === "windows" ? "Windows" : "Android")}
                          <span className="ml-2 text-xs font-normal text-muted-foreground">
                            {d.platform === "windows" ? "Windows" : "Android"}
                            {d.os_version ? ` · ${d.os_version}` : ""}
                          </span>
                        </p>
                        <p className="font-mono text-xs text-muted-foreground" title={d.device_id}>
                          {d.device_id}
                        </p>
                        {d.serial && (
                          <p className="font-mono text-xs text-muted-foreground">S/N {d.serial}</p>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-sm">
                    {d.app_version}
                    {d.registration_count > 1 && (
                      <p className="text-xs text-muted-foreground">регистраций: {d.registration_count}</p>
                    )}
                  </TableCell>
                  <TableCell>
                    <span className="font-mono text-xs" title={d.public_key}>
                      {short(d.public_key.replace("Ed25519:", ""), 6)}
                    </span>
                    {!d.key_verified && <p className="text-xs text-muted-foreground">подпись не проверена</p>}
                  </TableCell>
                  <TableCell>
                    {licenseBadge(d)}
                    <p className="mt-1 text-xs text-muted-foreground">
                      с {fmtDate(d.license_started_at)}
                      {d.license_accepted_version ? ` · лицензия v${d.license_accepted_version} принята` : ""}
                    </p>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">{fmtDateTime(d.last_seen_at)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        className="rounded-full"
                        onClick={() => {
                          setEditing(d);
                          setDateValue(d.license_expires_at ? d.license_expires_at.slice(0, 10) : "");
                        }}
                      >
                        <CalendarClock className="mr-1 h-3.5 w-3.5" /> Лицензия
                      </Button>
                      {d.status === "blocked" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          className="rounded-full"
                          onClick={() => act(() => adminUnblockDevice({ data: { id: d.id } }), "Разблокировано")}
                        >
                          <RotateCcw className="mr-1 h-3.5 w-3.5" /> Разблок.
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          className="rounded-full text-destructive"
                          onClick={() => {
                            const reason = window.prompt("Причина блокировки (необязательно):", "") ?? null;
                            if (reason === null) return;
                            void act(() => adminBlockDevice({ data: { id: d.id, reason } }), "Устройство в чёрном списке");
                          }}
                        >
                          <Ban className="mr-1 h-3.5 w-3.5" /> Блок
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
          <span>
            Найдено: {total} · страница {Math.min(page, pages)} из {pages}
          </span>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" className="rounded-full" disabled={page <= 1} onClick={() => setPage(page - 1)}>
              Назад
            </Button>
            <Button size="sm" variant="outline" className="rounded-full" disabled={page >= pages} onClick={() => setPage(page + 1)}>
              Вперёд
            </Button>
          </div>
        </div>
      </div>

      <div className="glass-panel rounded-3xl p-5">
        <h3 className="flex items-center gap-2 font-display text-lg font-bold">
          <ShieldOff className="h-5 w-5" /> Чёрный список
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">
          При регистрации сайт проверяет идентификатор устройства, серийный номер и публичный ключ. При совпадении в
          регистрации отказывается.
        </p>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <div>
            <Label className="text-xs">Тип</Label>
            <select
              value={blKind}
              onChange={(e) => setBlKind(e.target.value as typeof blKind)}
              className="mt-1 block h-9 rounded-full border border-input bg-background px-3 text-sm"
            >
              <option value="device_id">Идентификатор устройства</option>
              <option value="serial">Серийный номер</option>
              <option value="public_key">Публичный ключ</option>
            </select>
          </div>
          <div className="min-w-60 flex-1">
            <Label className="text-xs">Значение</Label>
            <Input value={blValue} onChange={(e) => setBlValue(e.target.value)} className="mt-1 rounded-full font-mono" />
          </div>
          <div className="min-w-48 flex-1">
            <Label className="text-xs">Причина</Label>
            <Input value={blReason} onChange={(e) => setBlReason(e.target.value)} className="mt-1 rounded-full" />
          </div>
          <Button
            className="rounded-full"
            disabled={!blValue.trim()}
            onClick={() =>
              act(async () => {
                await adminAddBlacklist({ data: { kind: blKind, value: blValue, reason: blReason } });
                setBlValue("");
                setBlReason("");
              }, "Добавлено в чёрный список")
            }
          >
            Добавить
          </Button>
        </div>

        <div className="mt-4 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Тип</TableHead>
                <TableHead>Значение</TableHead>
                <TableHead>Причина</TableHead>
                <TableHead>Добавлено</TableHead>
                <TableHead className="text-right" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {blacklist.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="py-6 text-center text-sm text-muted-foreground">
                    Список пуст
                  </TableCell>
                </TableRow>
              )}
              {blacklist.map((b) => (
                <TableRow key={b.id}>
                  <TableCell className="text-sm">
                    {b.kind === "device_id" ? "Устройство" : b.kind === "serial" ? "Серийный №" : "Ключ"}
                  </TableCell>
                  <TableCell className="font-mono text-xs" title={b.value}>
                    {short(b.value, 14)}
                  </TableCell>
                  <TableCell className="text-sm">{b.reason || "—"}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{fmtDateTime(b.created_at)}</TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="rounded-full text-destructive"
                      onClick={() => act(() => adminRemoveBlacklist({ data: { id: b.id } }), "Удалено из чёрного списка")}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Лицензия устройства</DialogTitle>
            <DialogDescription className="font-mono text-xs">{editing?.device_id}</DialogDescription>
          </DialogHeader>
          {editing && (
            <div className="space-y-4">
              <div>{licenseBadge(editing)}</div>
              <div>
                <Label className="text-xs">Продлить</Label>
                <div className="mt-1 flex flex-wrap gap-2">
                  {[1, 3, 6, 12].map((m) => (
                    <Button
                      key={m}
                      size="sm"
                      variant="outline"
                      className="rounded-full"
                      onClick={() =>
                        act(async () => {
                          await adminSetDeviceLicense({ data: { id: editing.id, mode: "extend_months", months: m } });
                          setEditing(null);
                        }, `Продлено на ${m} мес.`)
                      }
                    >
                      +{m} мес.
                    </Button>
                  ))}
                  <Button
                    size="sm"
                    className="rounded-full"
                    onClick={() =>
                      act(async () => {
                        await adminSetDeviceLicense({ data: { id: editing.id, mode: "set_full" } });
                        setEditing(null);
                      }, "Выдана бессрочная лицензия")
                    }
                  >
                    Бессрочная
                  </Button>
                </div>
              </div>
              <div>
                <Label className="text-xs">Или задать дату окончания</Label>
                <div className="mt-1 flex gap-2">
                  <Input type="date" value={dateValue} onChange={(e) => setDateValue(e.target.value)} className="rounded-full" />
                  <Button
                    variant="outline"
                    className="rounded-full"
                    disabled={!dateValue}
                    onClick={() =>
                      act(async () => {
                        await adminSetDeviceLicense({ data: { id: editing.id, mode: "set_date", date: dateValue } });
                        setEditing(null);
                      }, "Дата обновлена")
                    }
                  >
                    Установить
                  </Button>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="ghost" className="rounded-full" onClick={() => setEditing(null)}>
              Закрыть
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
