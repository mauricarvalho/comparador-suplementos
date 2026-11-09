import { classifyPromo, type Snap } from "../src/lib/promo";

const day = (i: number) => `2026-01-${String(i + 1).padStart(2, "0")}`;
const mk = (prices: number[], originals: (number | null)[] | number | null): Snap[] =>
  prices.map((p, i) => ({ day: day(i), price: p, original: Array.isArray(originals) ? originals[i] : originals }));

let fail = 0;
const check = (name: string, snaps: Snap[], want: string) => {
  const r = classifyPromo(snaps);
  if (r.verdict !== want) { fail++; console.error(`✗ ${name}: ${r.verdict} ≠ ${want}`, r.detail); }
};

check("curto", mk([100, 100, 100], 150), "historico_curto");
check("sem de/por", mk([100, 100, 102, 100, 99, 100, 100, 101], null), "sem_de_por");
check("desconto permanente", mk([99.9, 99.9, 99.9, 99.9, 99.9, 99.9, 99.9, 99.9, 99.9, 99.9], 149.9), "promocao_falsa");
check("desconto permanente, De some um dia", mk(Array(10).fill(89), [129, 129, 129, 129, null, 129, 129, 129, 129, 129]), "promocao_falsa");
check("inflou para baixar", mk([100, 100, 100, 130, 130, 130, 100, 100], [null, null, null, null, null, null, 130, 130]), "preco_inflado");
check("promoção real", mk([120, 120, 120, 120, 120, 120, 120, 120, 120, 95], [null, null, null, null, null, null, null, null, null, 120]), "promocao_real");
check("De presente mas preço só oscila", mk([100, 103, 97, 101, 99, 104, 98, 100], 110), "indefinido");
check("snapshots fora de ordem", [...mk([100, 100, 100, 100, 100, 100, 100, 100], 150)].reverse(), "promocao_falsa");
check("preço zero ignorado", [...mk([100, 100, 100, 100, 100, 100, 100], 150), { day: "2026-02-01", price: 0, original: null }], "promocao_falsa");

console.log(`promo: ${9 - fail}/9 ok`);
if (fail) process.exit(1);
