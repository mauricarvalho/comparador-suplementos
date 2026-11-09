import { timingSafeEqual } from "node:crypto";

/** Bearer ADMIN_TOKEN, ?token=, ou Bearer CRON_SECRET (cron da Vercel). Comparação em tempo constante. */
export function isAuthorized(req: Request): boolean {
  const url = new URL(req.url);
  const auth = req.headers.get("authorization") || "";
  const bearer = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  const qs = url.searchParams.get("token") || "";
  const eq = (c: string, expected: string | undefined) => !!expected && c.length === expected.length && timingSafeEqual(Buffer.from(c), Buffer.from(expected));
  return eq(bearer, process.env.ADMIN_TOKEN) || eq(qs, process.env.ADMIN_TOKEN) || eq(bearer, process.env.CRON_SECRET);
}
