// Sessão do admin: cookie assinado (HMAC-SHA256, Web Crypto). Segredo = ADMIN_TOKEN. Sem estado no servidor; 30 dias.
// Formato: exp + "." + base64url(hmac(exp)). Copiado do site de pneus.
export const COOKIE = "rr_admin";
export const MOCK_COOKIE = "rr_mock";
const DAYS = 30;
const enc = new TextEncoder();
const b64 = (buf: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

async function hmac(secret: string, msg: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64(await crypto.subtle.sign("HMAC", key, enc.encode(msg)));
}
export async function signSession(secret: string): Promise<{ value: string; expires: Date }> {
  const exp = Date.now() + DAYS * 864e5;
  return { value: `${exp}.${await hmac(secret, String(exp))}`, expires: new Date(exp) };
}
export async function verifySession(secret: string | undefined, cookie: string | undefined): Promise<boolean> {
  if (!secret || !cookie) return false;
  const [payload, sig] = cookie.split(".");
  if (!payload || !sig || Number(payload) < Date.now()) return false;
  const expect = await hmac(secret, payload);
  if (expect.length !== sig.length) return false;
  let diff = 0;
  for (let i = 0; i < expect.length; i++) diff |= expect.charCodeAt(i) ^ sig.charCodeAt(i);
  return diff === 0;
}
