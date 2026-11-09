import { exchangeCode } from "@/lib/mlAuth";

export const dynamic = "force-dynamic";

/** Redirect URI cadastrada na aplicação do ML. Recebe ?code= e guarda os tokens no banco. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const error = url.searchParams.get("error");
  if (error) return new Response(`Autorização negada: ${error}`, { status: 400 });
  if (!code) return new Response("Faltou o parâmetro code", { status: 400 });
  try {
    const userId = await exchangeCode(code, `${url.origin}${url.pathname}`);
    return new Response(`Mercado Livre autorizado (usuário ${userId ?? "?"}). Agora rode /api/cron/crawl?token=…`, { headers: { "content-type": "text/plain; charset=utf-8" } });
  } catch (e) { return new Response(String(e), { status: 500 }); }
}
