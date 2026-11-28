import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import {
  ADMIN_COOKIE,
  createAdminToken,
  readCookieValue,
  verifyAdminToken,
} from "./admin-auth-core";

const MAX_AGE = 7 * 24 * 60 * 60;

export function isAdminRequest(request: Request): boolean {
  return verifyAdminToken(readCookieValue(request.headers.get("cookie"), ADMIN_COOKIE));
}

export async function isAdminSession(): Promise<boolean> {
  const jar = await cookies();
  return verifyAdminToken(jar.get(ADMIN_COOKIE)?.value);
}

export function attachAdminCookie(response: NextResponse): NextResponse {
  response.cookies.set(ADMIN_COOKIE, createAdminToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
  return response;
}

export function clearAdminCookie(response: NextResponse): NextResponse {
  response.cookies.set(ADMIN_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return response;
}
