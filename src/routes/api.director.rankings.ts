import { createFileRoute } from "@tanstack/react-router";
import { requireDirector } from "@/lib/auth.server";
import { listUsers } from "@/lib/database.server";
import { getDataSnapshot } from "@/lib/snapshots.server";
import { buildGnRankings } from "@/lib/gn-ranking";

export const Route = createFileRoute("/api/director/rankings")({
  server: {
    handlers: {
      GET: async () => {
        if (!(await requireDirector()))
          return Response.json({ message: "Acesso restrito ao diretor." }, { status: 403 });
        const gns = listUsers()
          .filter((u) => u.role === "gn" && u.status === "approved")
          .map(({ id, name, partnerIds }) => ({ id, name, partnerIds }));
        return Response.json(
          buildGnRankings(
            gns,
            getDataSnapshot("mapa-parque").partners,
            getDataSnapshot("resultados-yoy"),
            getDataSnapshot("torres-servico").towers,
          ),
          { headers: { "Cache-Control": "no-store" } },
        );
      },
    },
  },
});
