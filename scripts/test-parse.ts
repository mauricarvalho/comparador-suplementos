// Regressão do parser com títulos no formato real do ML. Roda antes do build: falhou, não publica.
import { parseListing, type Flag, type MlAttr } from "../src/lib/parse";

type Case = { t: string; attrs?: MlAttr[]; netG: number | null; units: number; cat?: string; brand?: string | null; flavor?: string | null; ptype?: string | null; flags?: Flag[]; conf?: "alta" | "media" | "baixa" };
const C: Case[] = [
  // --- whey, unidade, peso no título ---
  { t: "Whey Protein Concentrado 1kg Growth Supplements Sabor Chocolate", netG: 1000, units: 1, cat: "whey", brand: "Growth", flavor: "Chocolate", ptype: "concentrado", conf: "media" },
  { t: "Top Whey 3w 900g Max Titanium - Baunilha", netG: 900, units: 1, cat: "whey", brand: "Max Titanium", flavor: "Baunilha", ptype: "blend", conf: "media" },
  { t: "Whey Protein Isolado Dux Nutrition 900g Cookies", netG: 900, units: 1, brand: "Dux Nutrition", flavor: "Cookies and Cream", ptype: "isolado" },
  { t: "Whey Nutri Pote 900g Integralmedica Chocolate Branco", netG: 900, units: 1, brand: "Integralmédica", flavor: "Chocolate Branco" },
  { t: "100% Whey Protein Probiotica 825g Morango", netG: 825, units: 1, brand: "Probiótica", flavor: "Morango", ptype: null },
  { t: "Gold Standard 100% Whey 2lbs (907g) Optimum Nutrition Double Rich Chocolate", netG: 907, units: 1, brand: "Optimum Nutrition", flavor: "Chocolate", flags: [], conf: "media" }, // 2 lb = 907 g: mesmo peso, não é multi_peso
  { t: "Whey Protein 1,8kg (4 Lbs) Black Skull Chocolate", netG: 1814, units: 1, flags: [] }, // 1800 vs 1814: <2%, mesmo peso; fica o último... ver nota
  { t: "Iso 100 Dymatize 5 Lbs Hidrolisado Gourmet Chocolate", netG: 2268, units: 1, brand: "Dymatize", ptype: "hidrolisado" },
  { t: "Whey Protein 2kg Refil Dark Lab Sabor Doce De Leite", netG: 2000, units: 1, brand: "Dark Lab", flavor: "Doce de Leite", flags: ["refil"], conf: "media" },
  { t: "Whey Protein 1,8kg Black Skull Bone Crusher Baunilha", netG: 1800, units: 1, brand: "Black Skull" },
  { t: "Whey Protein Concentrado 2,27kg Soldiers Nutrition Natural", netG: 2270, units: 1, brand: "Soldiers Nutrition", flavor: "Natural", ptype: "concentrado" },
  { t: "Whey 100% Pure 900gr Integralmedica Torta de Limão", netG: 900, units: 1, flavor: "Torta de Limão" },
  { t: "Whey Zero Lactose 450 g Dux Nutrition Baunilha", netG: 450, units: 1, brand: "Dux Nutrition" },
  // --- peso de proteína/dose NÃO é peso do pote ---
  { t: "Whey Protein 1kg 24g De Proteína Por Dose Growth Chocolate", netG: 1000, units: 1, brand: "Growth" },
  { t: "Whey Isolado 900g Dose 30g Com 27g Proteína - Dux", netG: 900, units: 1, brand: "Dux Nutrition" },
  // --- kits ---
  { t: "Kit 2x Whey Protein 1kg Growth Chocolate + Baunilha", netG: 1000, units: 2, brand: "Growth", flavor: "Chocolate", conf: "alta" },
  { t: "Kit 3 Potes Top Whey 3w 900g Max Titanium", netG: 900, units: 3, brand: "Max Titanium", conf: "alta" },
  { t: "Combo 2 Unidades Whey Concentrado 900g Dark Lab Morango", netG: 900, units: 2, conf: "alta" },
  { t: "2x Whey Protein Concentrado 1kg Soldiers", netG: 1000, units: 2, conf: "alta" },
  { t: "Whey Protein 900g Growth X2 Sabor Chocolate", netG: 900, units: 2 },
  { t: "Leve 3 Pague 2 Whey Protein 900g Integralmedica", netG: 900, units: 3 },
  { t: "Kit Whey Protein 1kg + Creatina 300g Growth", netG: 1000, units: 1, flags: ["combo_misto", "multi_peso", "kit_ambiguo"], conf: "baixa" },
  { t: "Kit 2 Whey Protein 900g + Coqueteleira Max Titanium", netG: 900, units: 2, flags: ["combo_misto"], conf: "baixa" },
  { t: "Kit Whey Protein Concentrado 1kg Growth", netG: 1000, units: 1, flags: ["kit_ambiguo"], conf: "baixa" }, // "Kit" sem número: ambíguo
  // --- ficha técnica ---
  { t: "Whey Protein Growth Chocolate", attrs: [{ id: "NET_WEIGHT", value_struct: { number: 1, unit: "kg" } }], netG: 1000, units: 1, flags: [] },
  { t: "Whey Protein Growth Chocolate", attrs: [{ id: "NET_WEIGHT", value_name: "900 g" }, { id: "UNITS_PER_PACK", value_name: "2" }], netG: 900, units: 2, conf: "alta" },
  // ficha com peso total do kit (1800 = 2×900): não é conflito
  { t: "Kit 2 Whey Protein 900g Growth Chocolate", attrs: [{ id: "NET_WEIGHT", value_struct: { number: 1800, unit: "g" } }], netG: 900, units: 2, conf: "alta" },
  // ficha discorda de verdade: título vence, flag
  { t: "Whey Protein 900g Growth Chocolate", attrs: [{ id: "NET_WEIGHT", value_struct: { number: 2000, unit: "g" } }], netG: 900, units: 1, flags: ["peso_conflitante"], conf: "baixa" },
  { t: "Whey Protein Growth", attrs: [{ id: "BRAND", value_name: "Growth Supplements" }, { id: "FLAVOR", value_name: "Chocolate" }], netG: null, units: 1, brand: "Growth", flavor: "Chocolate", flags: ["sem_peso"], conf: "baixa" },
  // --- sachê / amostra / cápsula / barra ---
  { t: "Whey Protein Sachê 30g Dose Única Growth Chocolate", netG: null, units: 1, flags: ["sache_amostra", "sem_peso"], conf: "baixa" },
  { t: "Amostra Whey Protein Isolado 25g Dux", netG: null, units: 1, flags: ["sache_amostra", "sem_peso"] },
  { t: "Display 10 Sachês Whey 30g Max Titanium", netG: null, units: 10, flags: ["sache_amostra"] },
  { t: "Creatina 120 Cápsulas Max Titanium", netG: null, units: 1, cat: "creatina", flags: ["capsula_tablete", "sem_peso"] },
  { t: "Barra De Proteína Whey Bar 12 Un Integralmedica", netG: null, units: 12, flags: ["barra"] },
  // --- sabores sortidos ---
  { t: "Whey Protein 900g Growth - Sabores", netG: 900, units: 1, flavor: null, flags: ["sabores_sortidos"], conf: "baixa" },
  { t: "Whey Protein 1kg Max Titanium Sabor A Escolher", netG: 1000, units: 1, flags: ["sabores_sortidos"] },
  // --- creatina ---
  { t: "Creatina Monohidratada 300g Growth Supplements", netG: 300, units: 1, cat: "creatina", brand: "Growth", ptype: "monohidratada", conf: "media" },
  { t: "Creatina Creapure 300g Integralmedica", netG: 300, units: 1, cat: "creatina", ptype: "creapure" },
  { t: "Creatina Monohidratada Pura 1kg Soldiers Nutrition", netG: 1000, units: 1, cat: "creatina" },
  { t: "Kit 2 Creatina 250g Max Titanium", netG: 250, units: 2, cat: "creatina", conf: "alta" },
  { t: "Creatina Micronizada 150g Dark Lab", netG: 150, units: 1, cat: "creatina", ptype: "micronizada" },
  { t: "Creatina Hcl 90 Caps Black Skull", netG: null, units: 1, cat: "creatina", ptype: "hcl", flags: ["capsula_tablete", "sem_peso"] },
  { t: "Creatina 100% Pura 500g + Beta Alanina 100g Probiotica", netG: 500, units: 1, cat: "creatina", flags: ["combo_misto", "multi_peso"], conf: "baixa" },
  // --- outras categorias ---
  { t: "Albumina 500g Naturovos Sabor Natural", netG: 500, units: 1, cat: "albumina", brand: "Naturovos", flavor: "Natural" },
  { t: "Proteína Vegetal 450g Puravida Baunilha", netG: 450, units: 1, cat: "proteina_vegetal", brand: "Puravida" },
  { t: "Hipercalórico Mass Titanium 3kg Max Titanium Morango", netG: 3000, units: 1, cat: "hipercalorico" },
  { t: "Whey Protein Vegano 500g Dux Chocolate", netG: 500, units: 1, cat: "whey" }, // "vegano" sem "proteína vegetal": vai para whey (cai para curadoria)
  { t: "Coqueteleira 600ml Growth Preta", netG: null, units: 1, cat: "outro", flags: ["acessorio", "sem_peso"] },
  // --- peso em libras e decimais com vírgula ---
  { t: "Whey Protein Nitro Tech 4 Lbs Muscletech Chocolate", netG: 1814, units: 1, brand: "Muscletech" },
  { t: "Whey Protein 2.27kg Adaptogen Baunilha", netG: 2270, units: 1, brand: "Adaptogen" },
  { t: "Whey Protein 1.000g Growth Chocolate", netG: 1000, units: 1 }, // "1.000g" com ponto de milhar: vira 1.000 → 1 g? precisa cair em 1000
];

let fail = 0;
for (const c of C) {
  const p = parseListing(c.t, c.attrs);
  const errs: string[] = [];
  if (p.netG !== c.netG) errs.push(`netG ${p.netG} ≠ ${c.netG}`);
  if (p.units !== c.units) errs.push(`units ${p.units} ≠ ${c.units}`);
  if (c.cat && p.category !== c.cat) errs.push(`cat ${p.category} ≠ ${c.cat}`);
  if (c.brand !== undefined && p.brand !== c.brand) errs.push(`brand ${p.brand} ≠ ${c.brand}`);
  if (c.flavor !== undefined && p.flavor !== c.flavor) errs.push(`flavor ${p.flavor} ≠ ${c.flavor}`);
  if (c.ptype !== undefined && p.ptype !== c.ptype) errs.push(`ptype ${p.ptype} ≠ ${c.ptype}`);
  if (c.flags) for (const f of c.flags) if (!p.flags.includes(f)) errs.push(`flag ${f} ausente (${p.flags.join(",")})`);
  if (c.flags && c.flags.length === 0 && p.flags.length) errs.push(`flags inesperadas ${p.flags.join(",")}`);
  if (c.conf && p.confidence !== c.conf) errs.push(`conf ${p.confidence} ≠ ${c.conf} (flags ${p.flags.join(",")})`);
  if (errs.length) { fail++; console.error(`✗ ${c.t}\n    ${errs.join(" | ")}`); }
}
console.log(`parse: ${C.length - fail}/${C.length} ok`);
if (fail) process.exit(1);
