import { parseListing } from "../src/lib/parse";
import { matchCurated, validateCurated, CURATED } from "../src/lib/curated";
import { metrics } from "../src/lib/normalize";

const errs = validateCurated();
if (errs.length) { console.error(errs.join("\n")); process.exit(1); }
if (CURATED.length < 40 || CURATED.length > 60) { console.error(`tabela com ${CURATED.length} produtos; alvo 40–60`); process.exit(1); }

type Case = [title: string, id: string | null, weightKnown?: boolean | null];
const C: Case[] = [
  ["Whey Protein Concentrado 1kg Growth Supplements Chocolate", "growth-whey-conc", true],
  ["Whey Protein Isolado 1kg Growth Baunilha", "growth-whey-iso", true],
  ["Whey Protein Hidrolisado Growth 1kg", "growth-whey-hidro", true],
  ["Creatina Monohidratada 250g Growth", "growth-creatina", true],
  ["Top Whey 3w 900g Max Titanium Baunilha", "max-top-whey-3w", true],
  ["Top Whey 3w Mais Sabor 900g Max Titanium Morango", "max-top-whey-3w-sabor", true],
  ["100% Whey 900g Max Titanium", "max-100-whey", true],
  ["Nutri Whey Protein 907g Integralmedica Chocolate", "integral-nutri-whey", true],
  ["Whey 100% Pure 900g Integralmedica", "integral-100-pure", true],
  ["Iso 100 Dymatize 5lbs Chocolate", "dymatize-iso100", true],
  ["Gold Standard 100% Whey 2lbs Optimum Nutrition", "on-gold-standard", true],
  ["Gold Standard 100% Isolate 1,32kg Optimum", "on-gold-isolate", true],
  ["Whey Protein Concentrado 900g Dux Nutrition Cookies", "dux-whey-conc", true],
  ["Whey Protein Isolado 900g Dux Nutrition", "dux-whey-iso", true],
  ["Whey Zero Lactose 450g Dux", "dux-whey-zero", true],
  ["Albumina 500g Naturovos", "naturovos-albumina", true],
  // peso que a linha não vende: casa, mas weightKnown=false (sinal de parse errado ou kit escondido)
  ["Whey Protein Concentrado 2kg Growth Chocolate", "growth-whey-conc", false],
  // sem marca conhecida: não casa
  ["Whey Protein Concentrado 900g Marca Desconhecida", null],
  // cápsulas: a linha exclui de propósito (não comparável por grama)
  ["Creatina Growth 300g em Cápsulas", null],
  ["Creatina Growth 300g", "growth-creatina", false], // Growth vende 250 g/1 kg: 300 g é tamanho desconhecido para a linha
  // kit casa normalmente (unidade = 1 pote)
  ["Kit 2 Whey Protein Concentrado 1kg Growth", "growth-whey-conc", true],
  // combo misto casa pelo primeiro produto, mas o relatório vai excluir pela flag
  ["Whey Protein Growth 1kg + Creatina 300g", "growth-whey-conc", true],
];

let fail = 0;
for (const [t, id, wk] of C) {
  const p = parseListing(t);
  const m = matchCurated(t, p);
  const got = m?.id ?? null;
  if (got !== id) { fail++; console.error(`✗ ${t}\n    match ${got} ≠ ${id} (brand=${p.brand} cat=${p.category} type=${p.ptype})`); continue; }
  if (wk !== undefined && m && m.weightKnown !== wk) { fail++; console.error(`✗ ${t}\n    weightKnown ${m.weightKnown} ≠ ${wk} (netG=${p.netG})`); }
}

// Métricas: Growth concentrado 1 kg a R$ 100 → 33,3 doses × 21 g = 700 g proteína → R$ 14,29 / 100 g
const p = parseListing("Whey Protein Concentrado 1kg Growth Chocolate");
const m = metrics(100, p, "growth-whey-conc");
const near = (a: number | null, b: number) => a != null && Math.abs(a - b) < 0.05;
if (!near(m.pricePerKg, 100) || !near(m.pricePer100gProtein, 14.29) || !near(m.pricePerDose, 3.0) || !m.estimated) { fail++; console.error("✗ metrics", m); }
const k = metrics(200, parseListing("Kit 2 Whey Protein Concentrado 1kg Growth Chocolate"), "growth-whey-conc");
if (!near(k.unitPrice, 100) || !near(k.pricePerKg, 100)) { fail++; console.error("✗ metrics kit", k); }
const n = metrics(100, parseListing("Whey Protein Growth Chocolate"), null);
if (n.pricePerKg !== null || n.unitPrice !== 100) { fail++; console.error("✗ metrics sem peso", n); }

console.log(`curated: ${C.length + 3 - fail}/${C.length + 3} ok (${CURATED.length} produtos na tabela)`);
if (fail) process.exit(1);
