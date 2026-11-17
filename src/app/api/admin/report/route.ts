import { isAuthorized } from "@/lib/admin";
import { activeListings, snapshots, lastRuns } from "@/lib/db";
import { buildReport, reportMarkdown } from "@/lib/report";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** ?format=json (padrão) | md. ?days=7 define a janela de "ativo". */
export async function GET(req: Request) {
  if (!(await isAuthorized(req))) return new Response("Unauthorized", { status: 401 });
  const url = new URL(req.url);
  const days = Number(url.searchParams.get("days")) || 7;
  const [rows, snaps, runs] = await Promise.all([activeListings(days), snapshots(45), lastRuns(10)]);
  const report = buildReport(rows, snaps);
  if (url.searchParams.get("format") === "md") return new Response(reportMarkdown(report), { headers: { "content-type": "text/markdown; charset=utf-8", "content-disposition": `attachment; filename="relatorio-${report.generatedAt.slice(0, 10)}.md"` } });
  return Response.json({ ...report, runs });
}
