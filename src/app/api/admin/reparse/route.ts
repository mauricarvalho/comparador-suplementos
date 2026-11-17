import { isAuthorized } from "@/lib/admin";
import { allForReparse, updateParsed } from "@/lib/db";
import { parseListing, type MlAttr } from "@/lib/parse";
import { matchCurated } from "@/lib/curated";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Re-roda o parser e o matcher sobre título + ficha já gravados. Mudou regra ou tabela curada? Deploy + esta rota, sem recrawl. */
export async function GET(req: Request) {
  if (!(await isAuthorized(req))) return new Response("Unauthorized", { status: 401 });
  const rows = await allForReparse();
  let changed = 0;
  for (const r of rows) {
    const raw = (r.attrs_raw || {}) as { item?: MlAttr[]; catalog?: MlAttr[] };
    const merged: MlAttr[] = [...(raw.item || []), ...(raw.catalog || []).filter((a) => !(raw.item || []).some((b) => b.id === a.id))];
    const parsed = parseListing(r.title, merged);
    const m = matchCurated(r.title, parsed);
    await updateParsed(r.item_id, parsed, m?.id ?? null, m?.weightKnown ?? null);
    changed++;
  }
  return Response.json({ reparsed: changed });
}
