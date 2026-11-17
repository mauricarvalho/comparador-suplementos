import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { COOKIE, MOCK_COOKIE, verifySession } from "./adminAuth";

const eq = (c: string, expected: string | undefined) => !!expected && c.length === expected.length && timingSafeEqual(Buffer.from(c), Buffer.from(expected));

/** Rotas de API: Bearer ADMIN_TOKEN, ?token=, Bearer CRON_SECRET (cron da Vercel) ou cookie de sessão do admin (botões do painel). */
export async function isAuthorized(req: Request): Promise<boolean> {
  const url = new URL(req.url);
  const auth = req.headers.get("authorization") || "";
  const bearer = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  const qs = url.searchParams.get("token") || "";
  if (eq(bearer, process.env.ADMIN_TOKEN) || eq(qs, process.env.ADMIN_TOKEN) || eq(bearer, process.env.CRON_SECRET)) return true;
  const sess = new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`).exec(req.headers.get("cookie") || "")?.[1];
  return verifySession(process.env.ADMIN_TOKEN, sess);
}

/** Server components: sessão válida pelo cookie. */
export async function isAdminSession(): Promise<boolean> {
  try { const c = await cookies(); return verifySession(process.env.ADMIN_TOKEN, c.get(COOKIE)?.value); } catch { return false; }
}

/** Modo mockup: só para o admin logado, só na sessão dele. Para todo mundo (e para o cron) o site usa dado real. */
export async function mockMode(): Promise<boolean> {
  if (process.env.FIXTURE === "1") return true; // desenvolvimento local
  try { const c = await cookies(); if (c.get(MOCK_COOKIE)?.value !== "1") return false; return verifySession(process.env.ADMIN_TOKEN, c.get(COOKIE)?.value); } catch { return false; }
}
