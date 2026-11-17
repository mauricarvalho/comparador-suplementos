import { neon } from "@neondatabase/serverless";
import type { Parsed } from "./parse";

// SQL explícito, sem ORM (mesma escolha do site de pneus: schema pequeno, fácil de auditar).
export function sql() {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  return neon(url);
}

let ready: Promise<void> | null = null;
export function ensureSchema() {
  const db = sql();
  if (!db) return Promise.resolve();
  if (!ready) {
    ready = (async () => {
      await db`CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
      // Um anúncio (item do ML). `parsed` é o resultado do parser na última passagem; `attrs` é o resumo da ficha técnica;
      // `attrs_raw` guarda a ficha inteira do item+catálogo para re-parsear sem recrawl.
      await db`CREATE TABLE IF NOT EXISTS listings (
        item_id TEXT PRIMARY KEY,
        catalog_id TEXT,
        domain_id TEXT,
        query TEXT NOT NULL,
        title TEXT NOT NULL,
        catalog_name TEXT,
        permalink TEXT NOT NULL,
        thumbnail TEXT,
        seller_id TEXT,
        seller TEXT,
        price NUMERIC(10,2),
        original_price NUMERIC(10,2),
        sold INT,
        attrs JSONB,
        attrs_raw JSONB,
        parsed JSONB,
        curated_id TEXT,
        weight_known BOOLEAN,
        first_seen TIMESTAMPTZ NOT NULL DEFAULT now(),
        seen_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
      await db`CREATE INDEX IF NOT EXISTS listings_seen ON listings (seen_at)`;
      await db`CREATE INDEX IF NOT EXISTS listings_cat ON listings ((parsed->>'category'))`;
      // Um ponto por anúncio por dia (o último crawl do dia prevalece). Guarda também o "De".
      await db`CREATE TABLE IF NOT EXISTS price_snapshots (item_id TEXT NOT NULL, day DATE NOT NULL, price NUMERIC(10,2) NOT NULL, original_price NUMERIC(10,2), units INT NOT NULL DEFAULT 1, net_g INT, PRIMARY KEY (item_id, day))`;
      await db`CREATE TABLE IF NOT EXISTS crawl_runs (id SERIAL PRIMARY KEY, started_at TIMESTAMPTZ NOT NULL, finished_at TIMESTAMPTZ, items INT, errors INT, detail JSONB)`;
      await db`ALTER TABLE listings ADD COLUMN IF NOT EXISTS official_store_id TEXT`;
      // Alerta por preço de proteína (R$/100 g) de um produto curado. Double opt-in por e-mail; token serve para confirmar e cancelar.
      await db`CREATE TABLE IF NOT EXISTS price_alerts (
        id SERIAL PRIMARY KEY, email TEXT NOT NULL, curated_id TEXT NOT NULL, target NUMERIC(10,2) NOT NULL,
        token TEXT NOT NULL UNIQUE, confirmed_at TIMESTAMPTZ, notified_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE (email, curated_id))`;
    })();
  }
  return ready;
}

export async function getSetting(key: string): Promise<string | null> {
  const db = sql(); if (!db) return null;
  await ensureSchema();
  const r = (await db`SELECT value FROM settings WHERE key = ${key}`) as { value: string }[];
  return r[0]?.value ?? null;
}
export async function setSetting(key: string, value: string) {
  const db = sql(); if (!db) return;
  await ensureSchema();
  await db`INSERT INTO settings (key, value, updated_at) VALUES (${key}, ${value}, now()) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`;
}

export type ListingIn = {
  item_id: string; catalog_id: string | null; domain_id: string | null; query: string; title: string; catalog_name: string | null;
  permalink: string; thumbnail: string | null; seller_id: string | null; seller: string | null;
  price: number | null; original_price: number | null; sold: number | null;
  attrs: Record<string, string> | null; attrs_raw: unknown; parsed: Parsed; curated_id: string | null; weight_known: boolean | null;
  official_store_id?: string | null;
};

export async function upsertListings(rows: ListingIn[]) {
  const db = sql(); if (!db || !rows.length) return;
  await ensureSchema();
  for (const r of rows) {
    await db`INSERT INTO listings (item_id, catalog_id, domain_id, query, title, catalog_name, permalink, thumbnail, seller_id, seller, price, original_price, sold, attrs, attrs_raw, parsed, curated_id, weight_known, official_store_id, seen_at)
             VALUES (${r.item_id}, ${r.catalog_id}, ${r.domain_id}, ${r.query}, ${r.title}, ${r.catalog_name}, ${r.permalink}, ${r.thumbnail}, ${r.seller_id}, ${r.seller}, ${r.price}, ${r.original_price}, ${r.sold},
                     ${r.attrs ? JSON.stringify(r.attrs) : null}, ${r.attrs_raw ? JSON.stringify(r.attrs_raw) : null}, ${JSON.stringify(r.parsed)}, ${r.curated_id}, ${r.weight_known}, ${r.official_store_id ?? null}, now())
             ON CONFLICT (item_id) DO UPDATE SET title = EXCLUDED.title, price = EXCLUDED.price, original_price = EXCLUDED.original_price, sold = EXCLUDED.sold, thumbnail = EXCLUDED.thumbnail, official_store_id = COALESCE(EXCLUDED.official_store_id, listings.official_store_id),
               seller = COALESCE(EXCLUDED.seller, listings.seller), attrs = COALESCE(EXCLUDED.attrs, listings.attrs), attrs_raw = COALESCE(EXCLUDED.attrs_raw, listings.attrs_raw),
               parsed = EXCLUDED.parsed, curated_id = EXCLUDED.curated_id, weight_known = EXCLUDED.weight_known, seen_at = now()`;
    if (r.price && r.price > 0) await db`INSERT INTO price_snapshots (item_id, day, price, original_price, units, net_g) VALUES (${r.item_id}, CURRENT_DATE, ${r.price}, ${r.original_price}, ${r.parsed.units}, ${r.parsed.netG})
             ON CONFLICT (item_id, day) DO UPDATE SET price = EXCLUDED.price, original_price = EXCLUDED.original_price, units = EXCLUDED.units, net_g = EXCLUDED.net_g`;
  }
}

export async function recordCrawlRun(r: { started_at: Date; items: number; errors: number; detail: unknown }) {
  const db = sql(); if (!db) return;
  await ensureSchema();
  await db`INSERT INTO crawl_runs (started_at, finished_at, items, errors, detail) VALUES (${r.started_at}, now(), ${r.items}, ${r.errors}, ${JSON.stringify(r.detail)})`;
  await db`DELETE FROM crawl_runs WHERE id NOT IN (SELECT id FROM crawl_runs ORDER BY id DESC LIMIT 60)`;
}

export type ListingRow = { item_id: string; catalog_id: string | null; domain_id: string | null; query: string; title: string; catalog_name: string | null; permalink: string; thumbnail?: string | null; seller: string | null; official_store_id?: string | null; price: number | null; original_price: number | null; sold: number | null; attrs: Record<string, string> | null; parsed: Parsed; curated_id: string | null; weight_known: boolean | null; first_seen: string; seen_at: string };

/** Anúncios vistos nos últimos N dias (ativos). */
export async function activeListings(days = 7): Promise<ListingRow[]> {
  const db = sql(); if (!db) return [];
  await ensureSchema();
  return (await db`SELECT item_id, catalog_id, domain_id, query, title, catalog_name, permalink, thumbnail, seller, official_store_id, price::float AS price, original_price::float AS original_price, sold, attrs, parsed, curated_id, weight_known, first_seen::text, seen_at::text
                   FROM listings WHERE seen_at > now() - make_interval(days => ${days}) ORDER BY seen_at DESC`) as ListingRow[];
}

/** Snapshots dos últimos N dias só dos anúncios pedidos (página de produto/marca). */
export async function snapshotsFor(itemIds: string[], days = 90): Promise<SnapRow[]> {
  const db = sql(); if (!db || !itemIds.length) return [];
  await ensureSchema();
  return (await db`SELECT item_id, to_char(day, 'YYYY-MM-DD') AS day, price::float AS price, original_price::float AS original FROM price_snapshots WHERE item_id = ANY(${itemIds}) AND day > CURRENT_DATE - ${days}::int ORDER BY item_id, day`) as SnapRow[];
}

/** Snapshots dos últimos N dias com o anúncio (para o índice mensal). */
export async function snapshotsWithListing(days = 180): Promise<(SnapRow & { curated_id: string | null; parsed: Parsed })[]> {
  const db = sql(); if (!db) return [];
  await ensureSchema();
  return (await db`SELECT s.item_id, to_char(s.day, 'YYYY-MM-DD') AS day, s.price::float AS price, s.original_price::float AS original, l.curated_id, l.parsed
                   FROM price_snapshots s JOIN listings l ON l.item_id = s.item_id WHERE s.day > CURRENT_DATE - ${days}::int`) as (SnapRow & { curated_id: string | null; parsed: Parsed })[];
}

// ---- Alertas ----
export type AlertRow = { id: number; email: string; curated_id: string; target: number; token: string; confirmed_at: string | null; notified_at: string | null };
export async function upsertAlert(email: string, curatedId: string, target: number, token: string): Promise<AlertRow | null> {
  const db = sql(); if (!db) return null;
  await ensureSchema();
  const r = (await db`INSERT INTO price_alerts (email, curated_id, target, token) VALUES (${email}, ${curatedId}, ${target}, ${token})
                      ON CONFLICT (email, curated_id) DO UPDATE SET target = EXCLUDED.target, notified_at = NULL RETURNING id, email, curated_id, target::float AS target, token, confirmed_at::text, notified_at::text`) as AlertRow[];
  return r[0] || null;
}
export async function confirmAlert(token: string): Promise<AlertRow | null> {
  const db = sql(); if (!db) return null;
  await ensureSchema();
  const r = (await db`UPDATE price_alerts SET confirmed_at = COALESCE(confirmed_at, now()) WHERE token = ${token} RETURNING id, email, curated_id, target::float AS target, token, confirmed_at::text, notified_at::text`) as AlertRow[];
  return r[0] || null;
}
export async function deleteAlert(token: string): Promise<boolean> {
  const db = sql(); if (!db) return false;
  await ensureSchema();
  return ((await db`DELETE FROM price_alerts WHERE token = ${token} RETURNING id`) as unknown[]).length > 0;
}
/** Alertas confirmados, não avisados nos últimos 7 dias. A comparação com o preço é feita em código (precisa da tabela curada). */
export async function pendingAlerts(): Promise<AlertRow[]> {
  const db = sql(); if (!db) return [];
  await ensureSchema();
  return (await db`SELECT id, email, curated_id, target::float AS target, token, confirmed_at::text, notified_at::text FROM price_alerts WHERE confirmed_at IS NOT NULL AND (notified_at IS NULL OR notified_at < now() - interval '7 days')`) as AlertRow[];
}
export async function markNotified(ids: number[]) {
  const db = sql(); if (!db || !ids.length) return;
  await db`UPDATE price_alerts SET notified_at = now() WHERE id = ANY(${ids})`;
}

/** Título + ficha de todos os anúncios, para re-parse em lote. */
export async function allForReparse(): Promise<{ item_id: string; title: string; attrs_raw: unknown }[]> {
  const db = sql(); if (!db) return [];
  await ensureSchema();
  return (await db`SELECT item_id, title, attrs_raw FROM listings`) as { item_id: string; title: string; attrs_raw: unknown }[];
}
export async function updateParsed(item_id: string, parsed: Parsed, curated_id: string | null, weight_known: boolean | null) {
  const db = sql(); if (!db) return;
  await db`UPDATE listings SET parsed = ${JSON.stringify(parsed)}, curated_id = ${curated_id}, weight_known = ${weight_known} WHERE item_id = ${item_id}`;
}

export type SnapRow = { item_id: string; day: string; price: number; original: number | null };
export async function snapshots(days = 45): Promise<SnapRow[]> {
  const db = sql(); if (!db) return [];
  await ensureSchema();
  return (await db`SELECT item_id, to_char(day, 'YYYY-MM-DD') AS day, price::float AS price, original_price::float AS original FROM price_snapshots WHERE day > CURRENT_DATE - ${days}::int ORDER BY item_id, day`) as SnapRow[];
}
export async function lastRuns(n = 10) {
  const db = sql(); if (!db) return [];
  await ensureSchema();
  return (await db`SELECT id, started_at::text, finished_at::text, items, errors, detail FROM crawl_runs ORDER BY id DESC LIMIT ${n}`) as { id: number; started_at: string; finished_at: string; items: number; errors: number; detail: unknown }[];
}
