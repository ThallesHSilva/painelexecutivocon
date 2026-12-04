import { createFileRoute } from "@tanstack/react-router";
import { readAuthUser, isSameOriginRequest } from "@/lib/auth.server";
import { ACTIVITY_PAGES, activityToday, type ActivityPeriod } from "@/lib/activity";
import { readActivityReport, recordActivity } from "@/lib/activity.server";

export const Route = createFileRoute("/api/activity")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const user = await readAuthUser();
        if (user?.role !== "director")
          return Response.json({ message: "Acesso restrito ao diretor." }, { status: 403 });
        const p = new URL(request.url).searchParams;
        const userId = p.has("user") ? Number(p.get("user")) : null;
        const page = Number(p.get("page") ?? "1");
        if (
          (userId !== null && (!Number.isSafeInteger(userId) || userId <= 0)) ||
          !Number.isSafeInteger(page) ||
          page < 1 ||
          page > 100000
        )
          return Response.json({ message: "Filtro inválido." }, { status: 400 });
        try {
          return Response.json(
            readActivityReport(
              (p.get("period") ?? "day") as ActivityPeriod,
              p.get("date") ?? activityToday(),
              userId,
              page,
            ),
            { headers: { "Cache-Control": "no-store" } },
          );
        } catch {
          return Response.json(
            { message: "Não foi possível carregar o histórico. Verifique o período." },
            { status: 400 },
          );
        }
      },
      POST: async ({ request }) => {
        const user = await readAuthUser();
        if (!user || user.role === "admin") return new Response(null, { status: 403 });
        if (!isSameOriginRequest(request)) return new Response(null, { status: 403 });
        if (Number(request.headers.get("content-length")) > 2048)
          return new Response(null, { status: 413 });
        try {
          const raw = await request.text();
          if (raw.length > 2048) return new Response(null, { status: 413 });
          const body = JSON.parse(raw);
          if (
            !["page_view", "filter", "export", "interaction"].includes(body.action) ||
            typeof body.page !== "string" ||
            !Object.hasOwn(ACTIVITY_PAGES, body.page)
          )
            return new Response(null, { status: 400 });
          const operations: Record<string, string> = {
            tab: "Alterou aba do painel",
            simulation: "Solicitou simulação",
            ranking: "Solicitou imagem de ranking",
          };
          if (body.action === "interaction" && !Object.hasOwn(operations, body.operation))
            return new Response(null, { status: 400 });
          const detail =
            body.action === "interaction"
              ? operations[body.operation]
              : body.action === "filter"
                ? body.filter === "gn"
                  ? "Filtro de GN"
                  : "Filtro de parceiros"
                : "";
          recordActivity(user, body.action, body.page, detail, true);
          return new Response(null, { status: 204 });
        } catch {
          return new Response(null, { status: 400 });
        }
      },
    },
  },
});
