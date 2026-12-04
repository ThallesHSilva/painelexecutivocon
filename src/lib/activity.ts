export const ACTIVITY_PAGES: Record<string, string> = {
  "/resultados": "Visão resultado",
  "/movel": "Oportunidades Móvel",
  "/ftth": "Oportunidades FTTH",
  "/licencas": "Licenças e serviços digitais",
  "/avancada": "Oportunidade avançada",
  "/invasao": "Invasão de carteira",
  "/quartil": "Quartil",
  "/qsc": "QSC",
  "/pbi": "PBI",
  "/certificacao": "Certificação",
  "/alimentacao": "Alimentar dados",
  "/usuarios": "Acessos",
  "/atividade": "Uso da plataforma",
  "/relatorio-executivo": "Relatório executivo",
};
export const ACTIVITY_ACTIONS = {
  login: "Entrou na plataforma",
  logout: "Saiu da plataforma",
  page_view: "Visualizou página",
  filter: "Alterou filtros",
  export: "Exportou arquivo",
  upload: "Importou base",
  access: "Atualizou acesso de usuário",
  password: "Alterou senha",
  certification: "Salvou prévia de certificação",
  interaction: "Interagiu com painel",
} as const;
export type ActivityAction = keyof typeof ACTIVITY_ACTIONS;
export type ActivityPeriod = "day" | "week" | "month";
export function activityToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}
export function activityRange(period: ActivityPeriod, date: string) {
  if (!["day", "week", "month"].includes(period) || !/^20\d{2}-\d{2}-\d{2}$/.test(date))
    throw new Error("Período inválido.");
  const day = new Date(date + "T00:00:00Z");
  if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== date)
    throw new Error("Data inválida.");
  if (period === "week") day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7));
  if (period === "month") day.setUTCDate(1);
  const startDate = day.toISOString().slice(0, 10);
  if (period === "month") day.setUTCMonth(day.getUTCMonth() + 1);
  else day.setUTCDate(day.getUTCDate() + (period === "week" ? 7 : 1));
  const endDate = day.toISOString().slice(0, 10);
  const end = new Date(endDate + "T03:00:00Z").toISOString();
  day.setUTCDate(day.getUTCDate() - 1);
  return {
    start: startDate + "T03:00:00.000Z",
    end,
    startDate,
    lastDate: day.toISOString().slice(0, 10),
  };
}
export interface ActivityReport {
  range: ReturnType<typeof activityRange>;
  startedAt: string;
  users: Array<{
    id: number;
    name: string;
    email: string;
    role: string;
    status: string;
    logins: number;
    views: number;
    actions: number;
    activeDays: number;
    lastActivity: string | null;
  }>;
  timeline: Array<{ bucket: string; events: number; users: number }>;
  events: Array<{
    id: number;
    userId: number;
    name: string;
    email: string;
    action: ActivityAction;
    page: string;
    detail: string;
    createdAt: string;
  }>;
  total: number;
  page: number;
}
