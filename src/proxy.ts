import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE, adminToken } from "@/lib/auth";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Pages de test : visiteur anonyme + variante A/B stable par visiteur.
  if (pathname.startsWith("/t/")) {
    const slug = pathname.split("/")[2] ?? "";
    const abKey = `ab_${slug}`.slice(0, 60);
    const visitor = request.cookies.get("lv")?.value ?? crypto.randomUUID();
    const variant = request.cookies.get(abKey)?.value ?? (Math.random() < 0.5 ? "A" : "B");
    const headers = new Headers(request.headers);
    headers.set("x-labo-visitor", visitor);
    headers.set("x-labo-variant", variant);
    const res = NextResponse.next({ request: { headers } });
    const opts = { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" as const };
    if (!request.cookies.get("lv")) res.cookies.set("lv", visitor, opts);
    if (!request.cookies.get(abKey)) res.cookies.set(abKey, variant, opts);
    return res;
  }

  // Espace d'administration : protégé si ADMIN_PASSWORD est défini.
  const password = process.env.ADMIN_PASSWORD;
  if (!password || pathname === "/admin/login") return NextResponse.next();
  const token = request.cookies.get(ADMIN_COOKIE)?.value;
  if (token && token === (await adminToken(password))) return NextResponse.next();
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  const login = new URL("/admin/login", request.url);
  login.searchParams.set("next", pathname);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/t/:path*", "/admin/:path*", "/api/pipeline/:path*", "/api/export/:path*"],
};
