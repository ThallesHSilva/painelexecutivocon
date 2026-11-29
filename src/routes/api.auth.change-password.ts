import { createFileRoute } from "@tanstack/react-router";
import {
  readAuthUser,
  isSameOriginRequest,
  validPassword,
  changeTemporaryPassword,
} from "@/lib/auth.server";

export const Route = createFileRoute("/api/auth/change-password")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const user = await readAuthUser();
        if (!user || !user.mustChangePassword || !isSameOriginRequest(request)) {
          return Response.json(
            { message: "Entre com sua senha temporária para continuar." },
            { status: 403 },
          );
        }
        try {
          const body = (await request.json()) as { password?: unknown; confirmation?: unknown };
          if (typeof body.password !== "string" || !validPassword(body.password)) {
            return Response.json(
              {
                message: "Use uma senha de 8 a 128 caracteres, com maiúscula, minúscula e número.",
              },
              { status: 400 },
            );
          }
          if (body.password !== body.confirmation) {
            return Response.json({ message: "As senhas não coincidem." }, { status: 400 });
          }
          if (!(await changeTemporaryPassword(user, body.password))) {
            return Response.json(
              {
                message:
                  "Escolha uma senha diferente da temporária. Se o acesso foi redefinido, entre novamente.",
              },
              { status: 409 },
            );
          }
          return Response.json({ updated: true }, { headers: { "Cache-Control": "no-store" } });
        } catch {
          return Response.json({ message: "Não foi possível alterar a senha." }, { status: 400 });
        }
      },
    },
  },
});
