// Camada do site sobre o fixture (roda com FIXTURE=1, definido no npm test).
import { ranking, brandPage, productPage, monthlyIndex, allBrands, pricePercentile } from "../src/lib/site";
import { fixtureData } from "../src/lib/fixture";

(async () => {
  let fail = 0;
  const ok = (c: boolean, m: string) => { if (!c) { fail++; console.error(`✗ ${m}`); } };
  const { rows, snaps } = fixtureData();
  ok(rows.length > 150, `fixture pequeno: ${rows.length}`);
  const r = await ranking("whey");
  ok(r.ranked.length > 30, `ranking whey ${r.ranked.length}`);
  ok(r.excluded.length >= 4, `excluídos ${r.excluded.length}`);
  for (let i = 1; i < r.ranked.length; i++) ok(r.key(r.ranked[i - 1])! <= r.key(r.ranked[i])!, "ranking fora de ordem");
  ok(r.ranked.every((l) => l.curated && l.parsed.confidence !== "baixa"), "ranking com anúncio não confiável ou sem rótulo");
  ok(r.excluded.every((e) => e.reason.length > 3), "excluído sem motivo");
  ok(r.stats.fakePromos > 0, "nenhuma promoção falsa detectada no fixture");
  const cre = await ranking("creatina");
  ok(cre.ranked.length > 5 && cre.ranked.every((l) => l.m.pricePerKg != null), "creatina por kg");

  const brands = await allBrands();
  ok(brands.some((b) => b.slug === "growth" && b.curated > 0), "marca growth");
  ok(brands.some((b) => b.slug === "nutrify" && b.curated === 0), "marca sem tabela");
  const g = await brandPage("growth");
  ok(!!g && g.products.length >= 3, "brandPage growth");
  ok(!!g && g.honesty.withHistory > 0 && g.officialVsResale.length > 0, "honestidade/oficial vs revenda vazios");
  ok((await brandPage("marca-inexistente")) === null, "marca inexistente deveria ser null");

  const p = await productPage("growth-whey-conc");
  ok(!!p && !!p.best && p.listings.length > 0, "productPage growth-whey-conc");
  ok(!!p && p.hist.length >= 30, `histórico curto: ${p?.hist.length}`);
  ok(!!p && p.pct != null && p.pct.pct >= 0 && p.pct.pct <= 100, "percentil");
  ok((await productPage("nao-existe")) === null, "produto inexistente");
  ok(pricePercentile("MLB999999", 10, snaps) === null, "percentil sem histórico deveria ser null");

  const idx = await monthlyIndex();
  ok((idx.whey || []).length >= 2 && idx.whey.every((m) => m.median > 0), "índice mensal whey");
  console.log(`site: ${fail ? "FALHOU" : "ok"} (ranking ${r.ranked.length}, excluídos ${r.excluded.length}, marcas ${brands.length}, meses ${idx.whey?.length})`);
  if (fail) process.exit(1);
})();
