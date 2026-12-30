import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/session-cookie";

const OPEN = ["/admin/login", "/admin/setup"];

// A quick redirect for visitors with no session cookie. This is not the security
// check: requireUser() looks the session up in the database on every page and action.
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (!OPEN.includes(pathname) && !request.cookies.has(SESSION_COOKIE)) {
    return NextResponse.redirect(new URL("/admin/login", request.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ["/admin/:path*"] };
