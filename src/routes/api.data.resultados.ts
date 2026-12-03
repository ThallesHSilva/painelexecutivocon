import { createFileRoute } from "@tanstack/react-router";
import { readAuthUser } from "@/lib/auth.server";
import { buildAuthorizedResultsPayload } from "@/lib/results-access";
import { getDataSnapshot } from "@/lib/snapshots.server";
import { listUsers } from "@/lib/database.server";

export const Route = createFileRoute("/api/data/resultados")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const user = await readAuthUser();
        if (!user || user.role === "admin") {
          return Response.json({ message: "Acesso não autorizado." }, { status: 403 });
        }
        const gnId = new URL(request.url).searchParams.get("gn");
        let viewUser = user;
        if (gnId !== null) {
          if (user.role !== "director") {
            return Response.json({ message: "Acesso restrito ao diretor." }, { status: 403 });
          }
          const gn = listUsers().find(
            (candidate) =>
              candidate.id === Number(gnId) &&
              candidate.role === "gn" &&
              candidate.status === "approved",
          );
          if (!gn) return Response.json({ message: "GN ativo não encontrado." }, { status: 404 });
          // Apply the same data scope as a GN login, without changing the director's permissions.
          viewUser = { ...user, role: "gn", partnerIds: gn.partnerIds };
        }

        const mapa = getDataSnapshot("mapa-parque");
        const resultados = getDataSnapshot("resultados-yoy");
        const bestGuess = getDataSnapshot("best-guess");
        const portabilidade = getDataSnapshot("portabilidade-analitica");
        return Response.json(
          buildAuthorizedResultsPayload(viewUser, {
            mapa,
            resultados,
            bestGuess,
            portabilidade,
            torres: getDataSnapshot("torres-servico"),
          }),
          { headers: { "Cache-Control": "no-store" } },
        );
      },
    },
  },
});
