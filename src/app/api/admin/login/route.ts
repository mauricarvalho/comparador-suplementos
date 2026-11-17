import { timingSafeEqual } from "node:crypto";
import { COOKIE, MOCK_COOKIE, signSession } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

/** POST token → cookie de sessão (HttpOnly, 30 dias). DELETE → sai e desliga o mockup. */
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const token = String(form?.get("token") || "");
  const expected = process.env.ADMIN_TOKEN || "";
  const ok = expected && token.length === expected.length && timingSafeEqual(Buffer.from(token), Buffer.from(expected));
  if (!ok) return Response.redirect(new URL("/admin/login?erro=1", req.url), 303);
  const s = await signSession(expected);
  return new Response(null, { status: 303, headers: { location: new URL("/admin", req.url).toString(), "set-cookie": `${COOKIE}=${s.value}; Path=/; HttpOnly; Secure; SameSite=Lax; Expires=${s.expires.toUTCString()}` } });
}
export async function DELETE(req: Request) {
  const h = new Headers({ location: new URL("/", req.url).toString() });
  h.append("set-cookie", `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`);
  h.append("set-cookie", `${MOCK_COOKIE}=; Path=/; Secure; SameSite=Lax; Max-Age=0`);
  return new Response(null, { status: 303, headers: h });
}
