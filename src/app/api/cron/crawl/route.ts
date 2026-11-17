import { crawlQuery, QUERIES, type QueryStats } from "@/lib/ml";
import { isAuthorized } from "@/lib/admin";
import { getSetting, setSetting, recordCrawlRun } from "@/lib/db";
import { dispatchAlerts } from "@/lib/alerts";

export const dynamic = "force-dynamic";
export const maxDuration = 300; // Vercel Pro

/** Cron 2×/dia (vercel.json) ou manual (?token=ADMIN_TOKEN). Rodízio de queries com orçamento de tempo:
 *  começa onde a última execução parou. ?q=whey+protein força uma query só; ?pages=1 reduz a profundidade. */
export async function GET(req: Request) {
  if (!(await isAuthorized(req))) return new Response("Unauthorized", { status: 401 });
  const startedAt = new Date();
  const url = new URL(req.url);
  const budgetMs = (Number(process.env.CRAWL_BUDGET_SEC) || 240) * 1000;
  const deadline = startedAt.getTime() + budgetMs;
  const pages = Number(url.searchParams.get("pages")) || 2;
  const only = url.searchParams.get("q");
  const cursor = Number((await getSetting("crawl_cursor").catch(() => null)) || 0) % QUERIES.length;
  const order = only ? QUERIES.filter((x) => x.q === only) : [...QUERIES.slice(cursor), ...QUERIES.slice(0, cursor)];
  const results: Record<string, QueryStats | string> = {};
  let done = 0;
  for (const { q } of order) {
    if (Date.now() > deadline - 20000) break; // 20 s de folga para gravar e responder
    try { results[q] = await crawlQuery(q, { pages, deadline }); } catch (e) { results[q] = String(e); }
    done++;
  }
  if (!only) await setSetting("crawl_cursor", String((cursor + done) % QUERIES.length)).catch(() => {});
  const ok = Object.values(results).filter((r): r is QueryStats => typeof r !== "string");
  const totals = { queries: done, items: ok.reduce((a, r) => a + r.items, 0), priced: ok.reduce((a, r) => a + r.priced, 0), errors: Object.values(results).filter((r) => typeof r === "string").length, seconds: Math.round((Date.now() - startedAt.getTime()) / 1000) };
  await recordCrawlRun({ started_at: startedAt, items: totals.items, errors: totals.errors, detail: results }).catch(() => {});
  const alerts = await dispatchAlerts(process.env.SITE_URL || url.origin).catch((e) => ({ error: String(e) }));
  return Response.json({ totals, nextCursor: (cursor + done) % QUERIES.length, alerts, results });
}
