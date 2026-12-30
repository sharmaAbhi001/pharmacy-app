import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { SESSION_COOKIE } from "@/lib/session-cookie";
import { connectDb } from "@/server/db/connect";
import { createSession, deleteSession, findUserBySession, type CurrentUser } from "./session-store";

// cache() means one database lookup for each request,
// however many components ask for the user.
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  // A session must be checked at the time of the request, never while prerendering.
  await connection();
  await connectDb();
  return findUserBySession(token);
});

// Call this first in every admin page and every admin action.
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/admin/login");
  return user;
}

export async function startSession(userId: string): Promise<void> {
  const { token, expiresAt } = await createSession(userId);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function endSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    await connectDb();
    await deleteSession(token);
  }
  store.delete(SESSION_COOKIE);
}
