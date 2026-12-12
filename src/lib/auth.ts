import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { getRepo } from "./data";
import { isStaff, isSuperAdmin } from "./roles";
import type { Profile } from "./types";

/** Resolved once per request. The role always comes from the database, never from the client. */
export const getCurrentUser = cache(async (): Promise<Profile | null> => {
  try {
    return await getRepo().getCurrentProfile();
  } catch (e) {
    // Let Next.js framework signals (dynamic rendering, redirects) propagate.
    if (e && typeof e === "object" && "digest" in e) throw e;
    console.error("[auth] could not resolve session", e);
    return null;
  }
});

export async function requireUser(next?: string): Promise<Profile> {
  const user = await getCurrentUser();
  if (!user) redirect(`/sign-in${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  if (user.is_suspended) redirect("/suspended");
  return user;
}

export async function requireStaff(): Promise<Profile> {
  const user = await requireUser("/station");
  if (!isStaff(user.role)) redirect("/dashboard?denied=1");
  return user;
}

export async function requireSuperAdmin(): Promise<Profile> {
  const user = await requireUser("/station");
  if (!isSuperAdmin(user.role)) redirect("/station?denied=1");
  return user;
}

/** For Server Actions: returns the user or a structured error instead of redirecting. */
export async function actionUser(): Promise<{ user: Profile } | { error: string }> {
  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in again." };
  if (user.is_suspended) return { error: "Your account is suspended." };
  return { user };
}

export function safeNext(next: unknown, fallback = "/dashboard"): string {
  return typeof next === "string" && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : fallback;
}
