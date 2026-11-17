import { authorizeUrl } from "@/lib/mlAuth";
import { isAuthorized } from "@/lib/admin";

export const dynamic = "force-dynamic";

/** Redireciona para a tela de autorização do ML. A redirect URI precisa estar cadastrada na aplicação (MELI_APP_ID). */
export async function GET(req: Request) {
  if (!(await isAuthorized(req))) return new Response("Unauthorized", { status: 401 });
  if (!process.env.MELI_APP_ID) return new Response("MELI_APP_ID não configurado", { status: 500 });
  const origin = process.env.SITE_URL || new URL(req.url).origin;
  return Response.redirect(authorizeUrl(`${origin}/api/ml/callback`), 302);
}
