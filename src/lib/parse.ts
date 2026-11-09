// Parser de anúncio de suplemento: título + ficha técnica do ML → peso líquido, unidades, sabor, tipo, marca e flags.
// Princípio: NUNCA inventar. Quando o dado não está no título nem nos atributos, o campo fica null e o anúncio
// cai em "não confiável". A régua de confiança é o que o relatório mede; esconder a dúvida inflaria o número.

export type MlAttr = { id?: string; name?: string; value_name?: string | null; value_struct?: { number?: number; unit?: string } | null };

export type Category = "whey" | "creatina" | "albumina" | "proteina_vegetal" | "hipercalorico" | "outro";
export type Source = "attrs" | "title" | "default" | "none";

export type Parsed = {
  category: Category;
  brand: string | null;
  /** peso líquido POR UNIDADE em gramas (sachê/cápsula ficam null: não comparáveis por kg) */
  netG: number | null;
  weightSrc: Source;
  units: number;
  unitsSrc: Source;
  flavor: string | null;
  /** whey: concentrado | isolado | hidrolisado | blend; creatina: monohidratada | creapure | micronizada | hcl | alcalina */
  ptype: string | null;
  flags: Flag[];
  /** "alta" = peso e unidades vindos de fonte explícita e sem flag bloqueante; "media" = unidade implícita (sem palavra de kit);
   *  "baixa" = sem peso, ou flag que torna o R$/kg sem sentido (combo, sachê, cápsula, sabores sortidos). */
  confidence: "alta" | "media" | "baixa";
};

export type Flag =
  | "sem_peso"          // nenhum peso líquido encontrado
  | "multi_peso"        // dois ou mais pesos diferentes no título (combo ou variação não resolvida)
  | "combo_misto"       // whey + creatina, + bcaa, + coqueteleira: preço cobre mais de um produto
  | "sache_amostra"     // sachê, amostra, dose única, display
  | "capsula_tablete"   // cápsulas/tabletes/gomas: não comparável por grama
  | "barra"             // barra de proteína (outra categoria)
  | "sabores_sortidos"  // "sabores variados", "2 sabores": o anúncio agrupa variações
  | "kit_ambiguo"       // palavra de kit sem número, ou número conflitante
  | "peso_conflitante"  // título e ficha técnica discordam
  | "refil"             // refil/pouch: ok para R$/kg, mas marca o formato
  | "acessorio";        // coqueteleira, pote vazio, dosador

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();

// ---- Marca ----
// Lista curta das marcas que dominam o volume no ML. Fora dela, a marca vem do atributo BRAND ou fica null.
export const BRANDS: [canon: string, re: RegExp][] = [
  ["Growth", /\bGROWTH\b/],
  ["Max Titanium", /\bMAX\s*TITANIUM\b|\bMAXTITANIUM\b/],
  ["Integralmédica", /\bINTEGRAL\s*MEDICA\b|\bINTEGRALMEDICA\b/],
  ["Dux Nutrition", /\bDUX\b/],
  ["Probiótica", /\bPROBIOTICA\b/],
  ["Black Skull", /\bBLACK\s*SKULL\b/],
  ["Atlhetica", /\bATLHETICA\b|\bATHLETICA\b/],
  ["Dark Lab", /\bDARK\s*LAB\b/],
  ["Darkness", /\bDARKNESS\b/],
  ["Soldiers Nutrition", /\bSOLDIERS\b/],
  ["Nutrata", /\bNUTRATA\b/],
  ["New Millen", /\bNEW\s*MILLEN\b/],
  ["Optimum Nutrition", /\bOPTIMUM\b|\bGOLD\s*STANDARD\b|\b(?:ON)\s+WHEY\b/],
  ["Dymatize", /\bDYMATIZE\b|\bISO\s*100\b/],
  ["Adaptogen", /\bADAPTOGEN\b/],
  ["Essential Nutrition", /\bESSENTIAL\s*NUTRITION\b/],
  ["Vitafor", /\bVITAFOR\b/],
  ["BodyAction", /\bBODY\s*ACTION\b/],
  ["Midway", /\bMIDWAY\b/],
  ["Under Labz", /\bUNDER\s*LABZ\b/],
  ["Shark Pro", /\bSHARK\s*PRO\b/],
  ["Profit", /\bPROFIT\b/],
  ["Puravida", /\bPURAVIDA\b|\bPURA\s*VIDA\b/],
  ["Nutrify", /\bNUTRIFY\b/],
  ["Leader Nutrition", /\bLEADER\s*NUTRITION\b/],
  ["Body Nutry", /\bBODY\s*NUTRY\b/],
  ["Muscletech", /\bMUSCLETECH\b|\bNITRO\s*TECH\b/],
  ["Naturovos", /\bNATUROVOS\b/],
  ["Salto's", /\bSALTO'?S\b/],
  ["Dr. Peanut", /\bDR\.?\s*PEANUT\b/],
  ["FTW", /\bFTW\b/],
  ["Boldsnacks", /\bBOLD\b/],
  ["Nutrilatina", /\bNUTRILATINA\b|\bAGE\b/],
  ["Fisio Lab", /\bFISIO\s*LAB\b/],
  ["Equaliv", /\bEQUALIV\b/],
  ["Rakkau", /\bRAKKAU\b/],
  ["Nutrends", /\bNUTRENDS\b/],
  ["CRN", /\bCRN\b/],
  ["Bio Nutri", /\bBIO\s*NUTRI\b/],
  ["Demons Lab", /\bDEMONS\s*LAB\b/],
  ["Iridium Labs", /\bIRIDIUM\b/],
  ["Performance Nutrition", /\bPERFORMANCE\s*NUTRITION\b/],
  ["Synthesize", /\bSYNTHESIZE\b/],
  ["Nutrex", /\bNUTREX\b/],
  ["BSN", /\bBSN\b|\bSYNTHA\s*-?\s*6\b/],
  ["Cellucor", /\bCELLUCOR\b/],
  ["3VS", /\b3VS\b/],
  ["Absolut Nutrition", /\bABSOLUT\s*NUTRITION\b/],
];

export function brandOf(title: string, attrs?: MlAttr[]): string | null {
  const t = norm(title);
  for (const [canon, re] of BRANDS) if (re.test(t)) return canon;
  const a = attrs?.find((x) => x?.id === "BRAND")?.value_name;
  if (a && !/^(gen[ée]rica?|sem marca|outros?)$/i.test(a)) {
    // atributo pode ter grafia diferente: tenta normalizar pela lista antes de aceitar como está
    const an = norm(a);
    for (const [canon, re] of BRANDS) if (re.test(an)) return canon;
    return a.trim();
  }
  return null;
}

// ---- Categoria ----
export function categoryOf(title: string): Category {
  const t = norm(title);
  if (/\bHIPERCAL[OÓ]RICO\b|\bMASS\s*GAINER\b|\bMASS\s*\d{4,5}\b|\bMASS\s*TITANIUM\b/.test(t)) return "hipercalorico";
  if (/\bALBUMINA\b/.test(t) && !/\bWHEY\b/.test(t)) return "albumina";
  if (/\bCREATIN[AE]\b/.test(t) && !/\bWHEY\b/.test(t)) return "creatina";
  if (/\b(?:PROTE[IÍ]NA|PROTEIN)\s+(?:VEGETAL|VEGANA|DE ERVILHA|DE ARROZ)\b|\bVEGAN\s+PROTEIN\b|\bPLANT\s*PROTEIN\b|\bPEA\s*PROTEIN\b/.test(t)) return "proteina_vegetal";
  if (/\bWHEY\b|\bPROTE[IÍ]NA\s+(?:DO\s+)?SORO\b|\bISO\s*100\b|\bGOLD\s*STANDARD\b/.test(t)) return "whey";
  return "outro";
}

// ---- Peso ----
const LB_G = 453.592;

/** Todos os pesos (g) citados no título, em ordem. Ignora "30g de proteína", "por dose", "X g por porção". */
export function weightsInTitle(title: string): number[] {
  const t = norm(title).replace(/,/g, ".");
  const out: number[] = [];
  // Remove trechos que são dose/proteína e não peso do pote: "24g de proteína", "30g por dose", "dose de 30g", "(30g)" seguido de PROTE/DOSE/PORC
  const cleaned = t
    // "1.000g" / "2.000 g": ponto de milhar, não decimal (só com exatamente 3 casas e unidade em gramas)
    .replace(/(\d)\.(\d{3})\s*(G|GR|GRS|GRAMAS)\b/g, "$1$2 $3")
    .replace(/\d+(?:\.\d+)?\s*G\s*(?:DE\s+)?(?:PROTE[IÍ]NA|PROT|PROTEIN|CARBO|BCAA|GLUTAMINA|CREATINA\s+POR)/g, " ")
    .replace(/\d+(?:\.\d+)?\s*G\s*(?:POR|\/)\s*(?:DOSE|PORC[AÃ]O|SCOOP|SACHE)/g, " ")
    .replace(/(?:DOSE|PORC[AÃ]O|SCOOP)\s*(?:DE\s+)?\d+(?:\.\d+)?\s*G/g, " ");
  const re = /(\d+(?:\.\d+)?)\s*(KG|KILOS?|QUILOS?|G|GR|GRS|GRAMAS|LBS?|LIBRAS?)\b/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(cleaned))) {
    const n = Number(m[1]);
    const u = m[2];
    if (!Number.isFinite(n) || n <= 0) continue;
    let g: number;
    if (/^K|^QU/.test(u)) g = n * 1000;
    else if (/^L/.test(u)) g = Math.round(n * LB_G);
    else g = n;
    // Pesos abaixo de 50 g são dose/sachê, não pote; acima de 15 kg é lixo (ex.: "50g" de proteína já removido acima).
    if (g >= 50 && g <= 15000) out.push(Math.round(g));
  }
  return out;
}

/** Peso líquido pela ficha técnica (NET_WEIGHT, UNIT_WEIGHT, NET_VOLUME em g/kg). 0 = ausente. */
export function weightFromAttributes(attrs?: MlAttr[]): number {
  if (!Array.isArray(attrs)) return 0;
  for (const a of attrs) {
    if (!/^(NET_WEIGHT|UNIT_WEIGHT|WEIGHT|NET_VOLUME|NET_CONTENT|PACKAGE_WEIGHT|TOTAL_NET_WEIGHT)$/.test(a?.id || "") && !/peso l[ií]quido|peso da unidade|conte[úu]do l[ií]quido/i.test(a?.name || "")) continue;
    const num = a.value_struct?.number;
    const unit = (a.value_struct?.unit || "").toLowerCase();
    if (num != null && Number.isFinite(num)) {
      const g = unit.startsWith("k") ? num * 1000 : unit.startsWith("lb") ? num * LB_G : /^(mg)$/.test(unit) ? num / 1000 : num;
      if (g >= 50 && g <= 15000) return Math.round(g);
    }
    const ws = weightsInTitle(String(a.value_name || ""));
    if (ws.length) return ws[0];
  }
  return 0;
}

// ---- Unidades (kit) ----
/** Quantidade pelo título. Adaptado de kitQuantity do site de pneus; vocabulário de suplemento (potes, un, x2, kit 2 whey). */
export function unitsFromTitle(title: string): { n: number; explicit: boolean; ambiguous: boolean } {
  const t = norm(title).replace(/[()\[\]]/g, " ");
  const pats = [
    /\b(?:KIT|COMBO|CONJUNTO|PACK|LEVE)\b[^0-9]{0,14}?\b([1-9]|1[0-2])\b/,             // Kit 2, Combo c/ 3, Leve 3
    /\b([1-9]|1[0-2])\s*(?:X\s*)?(?:POTES?|UNID(?:ADES?)?|UN|UNDS?|PCS?|PE[CÇ]AS|WHEY|CREATINAS?|ALBUMINAS?|EMBALAGENS?|FRASCOS?|SACHES?|DOSES)\b/, // 2 Potes, 3 Un, 2 Whey, 10 Sachês
    /\b([1-9]|1[0-2])\s*X\s*\d+(?:[.,]\d+)?\s*(?:KG|G|GR|LBS?)\b/,                    // 2x 900g, 3x1kg
    /\bX\s*([1-9]|1[0-2])\b/,                                                        // x2
    /\b([1-9]|1[0-2])\s*X\b(?!\s*\d)/,                                                // 2x (sem peso depois)
  ];
  for (const re of pats) {
    const m = re.exec(t);
    if (m) {
      const n = Number(m[1]);
      // "Kit 1" existe e significa unidade; "Leve 3 pague 2" → 3 unidades (o preço é das 3)
      return { n, explicit: true, ambiguous: false };
    }
  }
  if (/\bKIT\b|\bCOMBO\b/.test(t)) {
    // Kit sem número: pode ser "kit whey + creatina" (combo misto, tratado por flag) ou kit de 2 sem dizer. Ambíguo.
    return { n: 1, explicit: false, ambiguous: true };
  }
  if (/\bPAR\b/.test(t)) return { n: 2, explicit: true, ambiguous: false };
  return { n: 1, explicit: false, ambiguous: false };
}

export function unitsFromAttributes(attrs?: MlAttr[]): number {
  if (!Array.isArray(attrs)) return 0;
  for (const a of attrs) {
    if (/^(UNITS_PER_PACK|UNITS_PER_PACKAGE|PACK_UNITS|UNITS|PACKAGE_UNITS|UNITS_PER_KIT|KIT_UNITS)$/.test(a?.id || "") || /unidades por (kit|pacote|embalagem)|quantidade de unidades/i.test(a?.name || "")) {
      const n = Number(a.value_struct?.number ?? String(a.value_name || "").replace(/[^0-9.]/g, ""));
      if (n >= 1 && n <= 12) return Math.round(n);
    }
  }
  const sf = attrs.find((a) => a?.id === "SALE_FORMAT")?.value_name || "";
  if (/^unidade$|^unit$/i.test(sf.trim())) return 1;
  return 0;
}

// ---- Sabor ----
// Ordem importa: compostos antes dos simples ("chocolate branco" antes de "chocolate").
const FLAVORS: [canon: string, re: RegExp][] = [
  ["Cookies and Cream", /\bCOOKIES?\b/],
  ["Chocolate Branco", /\bCHOCOLATE\s+BRANCO\b|\bWHITE\s+CHOCOLATE\b/],
  ["Chocolate com Avelã", /\bCHOCOLATE\s+(?:COM\s+|C\/\s*)?AVEL[AÃ]\b|\bNUTELLA\b/],
  ["Chocolate com Amendoim", /\bCHOCOLATE\s+(?:COM\s+|C\/\s*)?AMENDOIM\b|\bPEANUT\s+BUTTER\b/],
  ["Chocolate com Menta", /\bCHOCOLATE\s+(?:COM\s+|C\/\s*)?MENTA\b/],
  ["Doce de Leite", /\bDOCE\s+DE\s+LEITE\b|\bDULCE\s+DE\s+LECHE\b/],
  ["Torta de Limão", /\bTORTA\s+DE\s+LIM[AÃ]O\b/],
  ["Mousse de Maracujá", /\bMOUSSE\s+DE\s+MARACUJ[AÁ]\b/],
  ["Frutas Vermelhas", /\bFRUTAS\s+VERMELHAS\b|\bBERRY\b|\bBERRIES\b/],
  ["Leite Ninho", /\bNINHO\b|\bLEITE\s+EM\s+P[OÓ]\b/],
  ["Banana com Canela", /\bBANANA\s+(?:COM\s+|C\/\s*)?CANELA\b/],
  ["Chocolate", /\bCHOCOLATE\b|\bCHOCO\b|\bCACAU\b|\bBRIGADEIRO\b|\bBROWNIE\b/],
  ["Baunilha", /\bBAUNILHA\b|\bVANILLA\b/],
  ["Morango", /\bMORANGO\b|\bSTRAWBERRY\b/],
  ["Banana", /\bBANANA\b/],
  ["Coco", /\bCOCO\b|\bBEIJINHO\b/],
  ["Café", /\bCAF[EÉ]\b|\bCAPPUCCINO\b|\bCAPUCCINO\b|\bMOCHA\b|\bCOFFEE\b/],
  ["Amendoim", /\bAMENDOIM\b|\bPA[CÇ]OCA\b|\bPEANUT\b/],
  ["Caramelo", /\bCARAMELO\b|\bCARAMEL\b/],
  ["Churros", /\bCHURROS\b/],
  ["Limão", /\bLIM[AÃ]O\b|\bLEMON\b/],
  ["Maracujá", /\bMARACUJ[AÁ]\b/],
  ["Açaí", /\bA[CÇ]A[IÍ]\b/],
  ["Avelã", /\bAVEL[AÃ]\b/],
  ["Pistache", /\bPISTACHE\b/],
  ["Nozes", /\bNOZES\b/],
  ["Abacaxi", /\bABACAXI\b/],
  ["Uva", /\bUVA\b/],
  ["Laranja", /\bLARANJA\b/],
  ["Tangerina", /\bTANGERINA\b/],
  ["Natural", /\bNATURAL\b|\bSEM\s+SABOR\b|\bUNFLAVOU?RED\b|\bNEUTRO\b|\bPURO\b/],
];

export function flavorOf(title: string, attrs?: MlAttr[]): { flavor: string | null; assorted: boolean } {
  const t = norm(title);
  if (/\bSABORES\b|\bSABOR\s+(?:A\s+)?ESCOLH|\bVARIADOS?\b|\bSORTIDOS?\b|\bDIVERSOS\b/.test(t)) return { flavor: null, assorted: true };
  for (const [canon, re] of FLAVORS) if (re.test(t)) return { flavor: canon, assorted: false };
  const a = attrs?.find((x) => x?.id === "FLAVOR" || /^sabor$/i.test(x?.name || ""))?.value_name;
  if (a) {
    const an = norm(a);
    for (const [canon, re] of FLAVORS) if (re.test(an)) return { flavor: canon, assorted: false };
    return { flavor: a.trim(), assorted: false };
  }
  return { flavor: null, assorted: false };
}

// ---- Tipo ----
export function typeOf(category: Category, title: string): string | null {
  const t = norm(title);
  if (category === "whey") {
    const iso = /\bISOLAD[OA]\b|\bISOLATE\b|\bISO\s*100\b|\bISO\b/.test(t);
    const hid = /\bHIDROLISAD[OA]\b|\bHYDROLY[SZ]ED\b|\bHYDRO\b/.test(t);
    const conc = /\bCONCENTRAD[OA]\b|\bCONCENTRATE\b|\bWPC\b/.test(t);
    const blendWord = /\b3W\b|\bBLEND\b|\bMIX\b|\b3\s*WHEY\b|\bTRI\s*WHEY\b/.test(t);
    // "100% Whey" sozinho é concentrado na prática, mas não está escrito: deixa null e a tabela curada resolve.
    if (blendWord || (iso && conc) || (iso && hid && conc)) return "blend";
    if (hid) return "hidrolisado";
    if (iso) return "isolado";
    if (conc) return "concentrado";
    return null;
  }
  if (category === "creatina") {
    if (/\bCREAPURE\b/.test(t)) return "creapure";
    if (/\bHCL\b|\bCLORIDRATO\b/.test(t)) return "hcl";
    if (/\bALCALINA\b|\bKRE[\s-]*ALKALYN\b/.test(t)) return "alcalina";
    if (/\bMICRONIZADA\b/.test(t)) return "micronizada";
    if (/\bMONO[\s-]*HIDRATADA\b|\bMONOHYDRATE\b/.test(t)) return "monohidratada";
    return null;
  }
  return null;
}

// ---- Flags ----
export function flagsOf(title: string, weights: number[], unitsAmbiguous: boolean, assorted: boolean): Flag[] {
  const t = norm(title);
  const f: Flag[] = [];
  if (/\bSACHE\b|\bSACHES\b|\bAMOSTRA\b|\bDOSE\s+[UÚ]NICA\b|\bDISPLAY\b|\bSINGLE\s+DOSE\b|\bPROVA\b|\bMONODOSE\b/.test(t)) f.push("sache_amostra");
  if (/\bC[AÁ]PSULAS?\b|\bCAPS\b|\bTABLETES?\b|\bTABS?\b|\bCOMPRIMIDOS?\b|\bGUMMIES\b|\bGOMAS\b/.test(t)) f.push("capsula_tablete");
  if (/\bBARRA\b|\bBARRINHA\b|\bBARS?\b|\bWAFER\b|\bALFAJOR\b/.test(t)) f.push("barra");
  if (/\bCOQUETELEIRA\b|\bSHAKEIRA\b|\bGARRAFA\b|\bDOSADOR\b|\bSCOOP\s+MEDIDOR\b/.test(t) && !/\bWHEY\b|\bCREATIN/.test(t)) f.push("acessorio");
  // Combo misto: produto principal + outro produto. O "+" ou "COM"/"E" ligando dois nomes de suplemento.
  const supp = ["WHEY", "CREATINA", "BCAA", "GLUTAMINA", "ALBUMINA", "PRE\\s*TREINO", "PRE-TREINO", "MALTODEXTRINA", "DEXTROSE", "HIPERCALORICO", "COLAGENO", "MULTIVITAMINICO", "CAFEINA", "BETA\\s*ALANINA", "TERMOGENICO", "OMEGA\\s*3", "COQUETELEIRA", "SHAKEIRA", "BARRA", "PASTA\\s+DE\\s+AMENDOIM", "ZMA", "ARGININA", "TAURINA"];
  const present = supp.filter((s) => new RegExp(`\\b${s}\\b`).test(t));
  const distinct = new Set(present.map((s) => (s.startsWith("PRE") ? "PRE" : s)));
  if (distinct.size >= 2 && (/\+|\bCOM\b|\bC\/|\bMAIS\b|\bE\b|\bCOMBO\b|\bKIT\b/.test(t))) f.push("combo_misto");
  if (/\bREFIL\b|\bREFILL\b|\bPOUCH\b|\bSACO\b/.test(t)) f.push("refil");
  // Dois pesos que diferem menos de 2% são o mesmo peso em unidades diferentes ("2lbs (907g)", "1,8kg 4lbs")
  const distinctW = weights.filter((w, i) => !weights.slice(0, i).some((p) => Math.abs(p - w) / w < 0.02));
  if (distinctW.length >= 2) f.push("multi_peso");
  if (unitsAmbiguous) f.push("kit_ambiguo");
  if (assorted) f.push("sabores_sortidos");
  return f;
}

// ---- Montagem ----
export function parseListing(title: string, attrs?: MlAttr[]): Parsed {
  const category = categoryOf(title);
  const brand = brandOf(title, attrs);
  const weights = weightsInTitle(title);
  const attrW = weightFromAttributes(attrs);
  const attrU = unitsFromAttributes(attrs);
  const tu = unitsFromTitle(title);
  const { flavor, assorted } = flavorOf(title, attrs);
  const flags = flagsOf(title, weights, tu.ambiguous, assorted);

  // Peso: ficha técnica manda quando existe; título é o fallback. Quando ambos existem e divergem (>10%), marca conflito
  // e fica com o título — a ficha do ML costuma ter o peso do KIT inteiro ("1800 g" para 2×900g) enquanto o título diz a unidade.
  let netG: number | null = null;
  let weightSrc: Source = "none";
  const titleW = weights.length === 1 ? weights[0] : weights.length > 1 ? Math.max(...weights) : 0; // multi_peso já está flagado
  if (attrW && titleW) {
    if (Math.abs(attrW - titleW) / titleW > 0.1) {
      // Caso comum: ficha com o total do kit. Se attrW ≈ titleW × unidades, não é conflito, é o total.
      const u = attrU || tu.n;
      if (u > 1 && Math.abs(attrW - titleW * u) / (titleW * u) <= 0.1) { netG = titleW; weightSrc = "title"; }
      else { netG = titleW; weightSrc = "title"; flags.push("peso_conflitante"); }
    } else { netG = attrW; weightSrc = "attrs"; }
  } else if (attrW) { netG = attrW; weightSrc = "attrs"; }
  else if (titleW) { netG = titleW; weightSrc = "title"; }
  if (!netG) flags.push("sem_peso");

  // Unidades: ficha (UNITS_PER_PACK) > título explícito > padrão 1.
  let units = 1;
  let unitsSrc: Source = "default";
  if (attrU) { units = attrU; unitsSrc = "attrs"; }
  else if (tu.explicit) { units = tu.n; unitsSrc = "title"; }
  // Título explícito que discorda da ficha: título vence (o vendedor escreve o kit no título; a ficha vem do catálogo, 1 por padrão)
  if (attrU && tu.explicit && tu.n !== attrU) { units = tu.n; unitsSrc = "title"; if (!flags.includes("kit_ambiguo")) flags.push("kit_ambiguo"); }

  const ptype = typeOf(category, title);

  const blocking: Flag[] = ["sem_peso", "combo_misto", "sache_amostra", "capsula_tablete", "barra", "acessorio", "sabores_sortidos", "multi_peso", "peso_conflitante", "kit_ambiguo"];
  let confidence: Parsed["confidence"];
  if (flags.some((x) => blocking.includes(x))) confidence = "baixa";
  else if (unitsSrc === "default") confidence = "media";
  else confidence = "alta";

  return { category, brand, netG, weightSrc, units, unitsSrc, flavor, ptype, flags: [...new Set(flags)], confidence };
}

/** Atributos que interessam para auditoria (grava compacto, não a ficha inteira). */
export function attrSummary(attrs?: MlAttr[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const a of attrs || []) {
    const id = a.id || "", name = a.name || "";
    const v = a.value_name || (a.value_struct?.number != null ? `${a.value_struct.number} ${a.value_struct.unit || ""}`.trim() : "");
    if (!v) continue;
    if (/WEIGHT|VOLUME|CONTENT|peso|conte[úu]do/i.test(id + name)) out[id || name] = v;
    else if (/UNITS|PACK|unidades/i.test(id + name)) out[id || name] = v;
    else if (/^(BRAND|FLAVOR|SALE_FORMAT|FORMAT|SUPPLEMENT_TYPE|PROTEIN_TYPE|LINE|MODEL|ITEM_CONDITION|GTIN|IS_SUITABLE_FOR_VEGANS|LACTOSE_FREE|EXPIRATION_DATE)$/.test(id)) out[id] = v;
  }
  return out;
}
