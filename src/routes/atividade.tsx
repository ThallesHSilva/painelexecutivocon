import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { RefreshCw, ChevronLeft, ChevronRight } from "lucide-react";
import { DashboardLayout } from "@/layouts/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TableScroll } from "@/components/TableScroll";
import {
  ACTIVITY_ACTIONS,
  ACTIVITY_PAGES,
  activityToday,
  type ActivityReport,
  type ActivityPeriod,
} from "@/lib/activity";

export const Route = createFileRoute("/atividade")({
  head: () => ({ meta: [{ title: "Uso da plataforma — Mapa Parque" }] }),
  component: ActivityPage,
});
const dateTime = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat("pt-BR", {
        timeZone: "America/Sao_Paulo",
        dateStyle: "short",
        timeStyle: "medium",
      }).format(new Date(value))
    : "Sem atividade no período";
const shortDate = (value: string) => value.split("-").reverse().join("/");

function ActivityPage() {
  const [period, setPeriod] = useState<ActivityPeriod>("day");
  const [date, setDate] = useState(activityToday);
  const [user, setUser] = useState("");
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ["activity", period, date, user, page],
    queryFn: async () => {
      const p = new URLSearchParams({ period, date, page: String(page) });
      if (user) p.set("user", user);
      const response = await fetch("/api/activity?" + p, { cache: "no-store" });
      if (!response.ok)
        throw new Error(
          response.status === 403
            ? "Este painel é exclusivo do diretor."
            : "Não foi possível carregar o histórico. Tente novamente.",
        );
      return (await response.json()) as ActivityReport;
    },
    refetchInterval: 60_000,
    retry: false,
  });
  const data = query.data;
  const users = data?.users.filter((u) => !user || String(u.id) === user) ?? [];
  const active = users.filter((u) => u.lastActivity);
  const total = (key: "logins" | "views" | "actions") => users.reduce((sum, u) => sum + u[key], 0);
  const buckets: string[] = [];
  if (data) {
    if (period === "day") for (let h = 0; h < 24; h++) buckets.push(String(h).padStart(2, "0"));
    else {
      const d = new Date(data.range.startDate + "T12:00:00Z");
      while (d.toISOString().slice(0, 10) <= data.range.lastDate) {
        buckets.push(d.toISOString().slice(0, 10));
        d.setUTCDate(d.getUTCDate() + 1);
      }
    }
  }
  const maximum = Math.max(1, ...(data?.timeline.map((b) => b.events) ?? []));
  return (
    <DashboardLayout title="Uso da plataforma">
      <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight md:text-[28px]">
            Uso da plataforma
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Acessos e movimentações por usuário · horário de Brasília
          </p>
        </div>
        <Button variant="outline" onClick={() => query.refetch()} disabled={query.isFetching}>
          <RefreshCw className="mr-2 size-4" />
          Atualizar
        </Button>
      </header>
      <div className="mb-6 flex flex-wrap items-end gap-3">
        <div>
          <span className="mb-1 block text-sm font-medium">Visão</span>
          <div
            className="flex rounded-md border border-input p-1"
            role="group"
            aria-label="Período do histórico"
          >
            {(
              [
                ["day", "Diária"],
                ["week", "Semanal"],
                ["month", "Mensal"],
              ] as const
            ).map(([value, label]) => (
              <Button
                key={value}
                size="sm"
                variant={period === value ? "default" : "ghost"}
                aria-pressed={period === value}
                onClick={() => {
                  setPeriod(value);
                  setPage(1);
                }}
              >
                {label}
              </Button>
            ))}
          </div>
        </div>
        <label className="text-sm font-medium">
          Data de referência
          <Input
            type="date"
            value={date}
            onChange={(e) => {
              if (e.target.value) {
                setDate(e.target.value);
                setPage(1);
              }
            }}
            className="mt-1 w-44"
          />
        </label>
        <label className="min-w-0 text-sm font-medium">
          Usuário
          <select
            className="mt-1 block h-10 w-full max-w-72 rounded-md border border-input bg-background px-3 text-sm"
            value={user}
            onChange={(e) => {
              setUser(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Todos os usuários</option>
            {data?.users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {query.isPending ? (
        <p role="status" className="py-12 text-muted-foreground">
          Carregando histórico…
        </p>
      ) : query.isError ? (
        <p role="alert" className="rounded-md border border-destructive/30 p-4 text-destructive">
          {query.error.message}
        </p>
      ) : (
        data && (
          <>
            <p className="mb-4 text-sm text-muted-foreground">
              {shortDate(data.range.startDate)} a {shortDate(data.range.lastDate)}
              {period === "week" && " · semana de segunda a domingo"}
            </p>
            <dl className="mb-8 grid grid-cols-2 gap-5 border-y border-border py-5 md:grid-cols-4">
              {[
                ["Usuários ativos", `${active.length} de ${users.length}`],
                ["Logins", total("logins")],
                ["Páginas visualizadas", total("views")],
                ["Ações realizadas", total("actions")],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-sm text-muted-foreground">{label}</dt>
                  <dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
            <section className="mb-8" aria-labelledby="activity-chart">
              <h2 id="activity-chart" className="mb-1 text-lg font-semibold">
                Movimentação no período
              </h2>
              <p className="mb-4 text-sm text-muted-foreground">
                Quantidade de registros {period === "day" ? "por hora" : "por dia"}. Passe sobre uma
                barra para ver o total.
              </p>
              <div className="overflow-x-auto rounded-md border border-border bg-card p-4">
                <div
                  className="relative flex h-36 min-w-[560px] items-end gap-1.5"
                  role="img"
                  aria-label="Distribuição das movimentações no período"
                >
                  {buckets.map((bucket) => {
                    const value = data.timeline.find((b) => b.bucket === bucket)?.events ?? 0;
                    return (
                      <div
                        key={bucket}
                        className="flex h-full min-w-0 flex-1 flex-col justify-end gap-2 text-center"
                        title={`${bucket}: ${value} registros`}
                      >
                        <span className="sr-only">
                          {bucket}: {value} registros
                        </span>
                        <div
                          className={value ? "min-h-1 rounded-t-sm bg-primary" : "h-px bg-border"}
                          style={{
                            height: value ? `${Math.max(2, (value / maximum) * 108)}px` : undefined,
                          }}
                        />
                        <span className="text-[10px] tabular-nums text-muted-foreground">
                          {period === "day" ? bucket + "h" : bucket.slice(-2)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
            <section className="mb-8" aria-labelledby="activity-users">
              <h2 id="activity-users" className="mb-3 text-lg font-semibold">
                Utilização por usuário
              </h2>
              <TableScroll>
                <Table>
                  <TableHeader>
                    <TableRow>
                      {[
                        "Usuário",
                        "Perfil",
                        "Logins",
                        "Páginas",
                        "Ações",
                        "Dias ativos",
                        "Última movimentação",
                      ].map((t) => (
                        <TableHead key={t}>{t}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {users.map((u) => (
                      <TableRow key={u.id}>
                        <TableCell>
                          <div className="font-medium">{u.name}</div>
                          <div className="text-xs text-muted-foreground">{u.email}</div>
                        </TableCell>
                        <TableCell>
                          {u.role === "director" ? "Diretor" : "GN"}
                          {u.status !== "approved" && (
                            <span className="block text-xs text-muted-foreground">
                              {u.status === "pending" ? "Pendente" : "Recusado"}
                            </span>
                          )}
                        </TableCell>
                        {[u.logins, u.views, u.actions, u.activeDays].map((v, i) => (
                          <TableCell key={i} className="tabular-nums">
                            {v}
                          </TableCell>
                        ))}
                        <TableCell className="whitespace-nowrap text-sm">
                          {dateTime(u.lastActivity)}
                        </TableCell>
                      </TableRow>
                    ))}
                    {!users.length && (
                      <TableRow>
                        <TableCell colSpan={7}>Nenhum usuário encontrado.</TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableScroll>
            </section>
            <section aria-labelledby="activity-events">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 id="activity-events" className="text-lg font-semibold">
                  Histórico de movimentações
                </h2>
                <span className="text-sm text-muted-foreground">{data.total} registros</span>
              </div>
              <TableScroll>
                <Table>
                  <TableHeader>
                    <TableRow>
                      {["Data e hora", "Usuário", "Movimentação", "Página / detalhe"].map((t) => (
                        <TableHead key={t}>{t}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.events.map((e) => (
                      <TableRow key={e.id}>
                        <TableCell className="whitespace-nowrap tabular-nums">
                          {dateTime(e.createdAt)}
                        </TableCell>
                        <TableCell>
                          <div className="font-medium">{e.name}</div>
                          <div className="text-xs text-muted-foreground">{e.email}</div>
                        </TableCell>
                        <TableCell>{ACTIVITY_ACTIONS[e.action]}</TableCell>
                        <TableCell>
                          {ACTIVITY_PAGES[e.page] ?? (e.page || "—")}
                          {e.detail && (
                            <span className="block text-xs text-muted-foreground">{e.detail}</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                    {!data.events.length && (
                      <TableRow>
                        <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                          Nenhuma movimentação registrada neste período.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableScroll>
              <div className="mt-3 flex items-center justify-end gap-3">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page === 1}
                  onClick={() => setPage((p) => p - 1)}
                  aria-label="Página anterior"
                >
                  <ChevronLeft className="size-4" />
                </Button>
                <span className="text-sm">
                  Página {page} de {Math.max(1, Math.ceil(data.total / 50))}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page * 50 >= data.total}
                  onClick={() => setPage((p) => p + 1)}
                  aria-label="Próxima página"
                >
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </section>
            <p className="mt-6 text-xs text-muted-foreground">
              Histórico disponível a partir de {dateTime(data.startedAt)}. As ações incluem filtros,
              exportações, importações e alterações confirmadas. Não representa tempo de permanência
              nem registra o fechamento da aba.
            </p>
          </>
        )
      )}
    </DashboardLayout>
  );
}
