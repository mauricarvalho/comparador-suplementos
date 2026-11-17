import { isAuthorized } from "@/lib/admin";
import { MOCK_COOKIE } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

/** Liga/desliga o modo mockup na sessão do admin (?on=1|0). O cookie sozinho não faz nada: loadAll exige sessão válida junto. */
export async function POST(req: Request) {
  if (!(await isAuthorized(req))) return new Response("Unauthorized", { status: 401 });
  const on = new URL(req.url).searchParams.get("on") === "1";
  const back = new URL(req.url).searchParams.get("back") || "/";
  return new Response(null, { status: 303, headers: { location: new URL(back, req.url).toString(), "set-cookie": `${MOCK_COOKIE}=${on ? "1" : ""}; Path=/; Secure; SameSite=Lax; ${on ? "Max-Age=86400" : "Max-Age=0"}` } });
}
