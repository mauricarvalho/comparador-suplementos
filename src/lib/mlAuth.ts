// OAuth do Mercado Livre (copiado do site de pneus). refresh_token é de uso único e muda a cada renovação: fica no banco.
import { getSetting, setSetting } from "./db";

const TOKEN_URL = "https://api.mercadolibre.com/oauth/token";
type TokenResponse = { access_token: string; refresh_token?: string; expires_in: number; user_id?: number };

async function store(t: TokenResponse) {
  if (!t.access_token) throw new Error(`ML oauth sem access_token: ${JSON.stringify(t)}`);
  const expiresAt = Date.now() + ((t.expires_in || 21600) - 300) * 1000;
  await setSetting("ml_access_token", t.access_token);
  if (t.refresh_token) await setSetting("ml_refresh_token", t.refresh_token);
  await setSetting("ml_expires_at", String(expiresAt));
  if (t.user_id != null) await setSetting("ml_user_id", String(t.user_id));
}

async function post(body: Record<string, string>): Promise<TokenResponse> {
  const res = await fetch(TOKEN_URL, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" }, body: new URLSearchParams(body).toString(), cache: "no-store" });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`ML oauth ${res.status}: ${JSON.stringify(json)}`);
  return json as TokenResponse;
}

export async function exchangeCode(code: string, redirectUri: string) {
  const t = await post({ grant_type: "authorization_code", client_id: process.env.MELI_APP_ID || "", client_secret: process.env.MELI_SECRET || "", code, redirect_uri: redirectUri });
  await store(t);
  return t.user_id;
}

export async function getAccessToken(): Promise<string | null> {
  if (process.env.MELI_ACCESS_TOKEN) return process.env.MELI_ACCESS_TOKEN;
  const expiresAt = Number((await getSetting("ml_expires_at")) || 0);
  const current = await getSetting("ml_access_token");
  if (current && Date.now() < expiresAt) return current;
  const refresh = await getSetting("ml_refresh_token");
  if (!refresh) return null;
  const t = await post({ grant_type: "refresh_token", client_id: process.env.MELI_APP_ID || "", client_secret: process.env.MELI_SECRET || "", refresh_token: refresh });
  await store(t);
  return t.access_token;
}

export function authorizeUrl(redirectUri: string) {
  const u = new URL("https://auth.mercadolivre.com.br/authorization");
  u.searchParams.set("response_type", "code");
  u.searchParams.set("client_id", process.env.MELI_APP_ID || "");
  u.searchParams.set("redirect_uri", redirectUri);
  return u.toString();
}
