// Detector de promoção falsa a partir do histórico diário (um snapshot por anúncio por dia).
// O ML expõe `original_price` (o "De") e `price` (o "Por"). A promoção é legítima se o "De" foi, de fato, o preço
// praticado em algum dia recente. Se o anúncio exibe "De/Por" todos os dias e o "Por" nunca mudou, o "De" é decorativo.
export type Snap = { day: string; price: number; original: number | null };

export type PromoVerdict =
  | "historico_curto"      // menos de MIN_DAYS snapshots: não dá para afirmar nada
  | "sem_de_por"           // nunca exibiu original_price
  | "promocao_falsa"       // De/Por em ≥ 80% dos dias e o Por variou < 3% no período: desconto permanente
  | "preco_inflado"        // o Por subiu e desceu dentro do período (≥ 15%) e o De coincide com o pico: infla para "baixar"
  | "promocao_real"        // De/Por presente e o Por hoje está ≥ 10% abaixo da mediana dos 30 dias
  | "indefinido";

export const MIN_DAYS = 7;

export function classifyPromo(snaps: Snap[]): { verdict: PromoVerdict; days: number; detail: Record<string, number | null> } {
  const s = [...snaps].sort((a, b) => a.day.localeCompare(b.day)).filter((x) => x.price > 0);
  const days = s.length;
  const prices = s.map((x) => x.price);
  const med = median(prices);
  const detail: Record<string, number | null> = { days, median: med, min: days ? Math.min(...prices) : null, max: days ? Math.max(...prices) : null, last: s.at(-1)?.price ?? null, lastOriginal: s.at(-1)?.original ?? null };
  if (days < MIN_DAYS) return { verdict: "historico_curto", days, detail };
  const withOrig = s.filter((x) => x.original != null && x.original > x.price);
  if (!withOrig.length) return { verdict: "sem_de_por", days, detail };
  const shareOrig = withOrig.length / days;
  const spread = (Math.max(...prices) - Math.min(...prices)) / med;
  detail.shareOrig = shareOrig; detail.spread = spread;
  // Desconto permanente: quase sempre com "De", e o "Por" praticamente fixo. O "De" nunca foi praticado.
  if (shareOrig >= 0.8 && spread < 0.03) return { verdict: "promocao_falsa", days, detail };
  // Inflou para baixar: existe um pico ≥ 15% acima da mediana, o preço atual voltou, e o "De" de hoje é ≈ o pico.
  const last = s.at(-1)!;
  const peak = Math.max(...prices);
  if (last.original && peak / med >= 1.15 && last.price <= med * 1.05 && Math.abs(last.original - peak) / peak < 0.05) return { verdict: "preco_inflado", days, detail };
  if (last.original && last.price <= med * 0.9) return { verdict: "promocao_real", days, detail };
  return { verdict: "indefinido", days, detail };
}

function median(a: number[]): number {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
