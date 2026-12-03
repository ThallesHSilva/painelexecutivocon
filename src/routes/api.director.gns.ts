import { createFileRoute } from "@tanstack/react-router";
import { requireDirector } from "@/lib/auth.server";
import { listUsers } from "@/lib/database.server";

export const Route = createFileRoute("/api/director/gns")({
  server: {
    handlers: {
      GET: async () => {
        if (!(await requireDirector())) {
          return Response.json({ message: "Acesso restrito ao diretor." }, { status: 403 });
        }
        const gns = listUsers()
          .filter((user) => user.role === "gn" && user.status === "approved")
          .map(({ id, name, partnerIds }) => ({ id, name, partnerIds }))
          .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
        return Response.json({ gns }, { headers: { "Cache-Control": "no-store" } });
      },
    },
  },
});
