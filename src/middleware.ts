import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import authConfig from "@/auth.config";

const { auth } = NextAuth(authConfig);

/**
 * Fast-path por token (Edge): barra deslogados e afasta papéis errados das
 * áreas /admin e /dashboard. Tokens antigos (sem role) valem como USER.
 * A autorização definitiva é sempre re-verificada no banco pelos layouts e
 * guards (getSessionContext/requireSuperAdmin) — o middleware é só a
 * primeira camada.
 */
export default auth((req) => {
  const { pathname } = req.nextUrl;
  const isAdminArea = pathname.startsWith("/admin");
  const isDashboardArea = pathname.startsWith("/dashboard");

  if ((isAdminArea || isDashboardArea) && !req.auth) {
    return NextResponse.redirect(new URL("/login", req.nextUrl.origin));
  }
  const role = req.auth?.user?.role ?? "USER";
  if (isAdminArea && role !== "SUPER_ADMIN") {
    return NextResponse.redirect(new URL("/dashboard", req.nextUrl.origin));
  }
  if (isDashboardArea && role === "SUPER_ADMIN") {
    return NextResponse.redirect(new URL("/admin", req.nextUrl.origin));
  }
  return NextResponse.next();
});

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
