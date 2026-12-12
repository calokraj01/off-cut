"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getRepo } from "@/lib/data";
import { actionUser, safeNext } from "@/lib/auth";
import { isDemoMode } from "@/lib/config";
import { emailSchema, fieldErrors, formToObject, passwordSchema, profileSchema, signInSchema, signUpSchema } from "@/lib/validation";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "@/lib/data/demo/store";
import type { FormState } from "./state";

export async function signInAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = formToObject(formData, ["email", "password"]);
  const parsed = signInSchema.safeParse(raw);
  if (!parsed.success) return { error: "Check the highlighted fields.", fieldErrors: fieldErrors(parsed.error), values: { email: raw.email ?? "" } };
  const result = await getRepo().signIn(parsed.data.email, parsed.data.password);
  if (!result.ok) return { error: result.error, values: { email: raw.email ?? "" } };
  const next = formData.get("next");
  const fallback = result.data && result.data.role !== "student" ? "/station" : "/dashboard";
  redirect(typeof next === "string" && next ? safeNext(next) : fallback);
}

export async function demoSignInAction(formData: FormData): Promise<void> {
  if (!isDemoMode) redirect("/sign-in");
  const email = String(formData.get("email") ?? "");
  if (!DEMO_ACCOUNTS.some((a) => a.email === email)) redirect("/sign-in");
  const result = await getRepo().signIn(email, DEMO_PASSWORD);
  if (!result.ok) redirect("/sign-in?error=demo");
  const account = DEMO_ACCOUNTS.find((a) => a.email === email)!;
  redirect(account.role === "student" ? "/dashboard" : "/station");
}

export async function signUpAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const keys = ["full_name", "email", "password", "department", "year_of_study"];
  const raw = formToObject(formData, keys);
  const values = { ...raw, password: "" };
  if (formData.get("terms") !== "on") {
    return { error: "Please accept the community guidelines and terms.", fieldErrors: { terms: "Required." }, values };
  }
  const parsed = signUpSchema.safeParse(raw);
  if (!parsed.success) return { error: "Check the highlighted fields.", fieldErrors: fieldErrors(parsed.error), values };
  const result = await getRepo().signUp(parsed.data);
  if (!result.ok) return { error: result.error, values };
  if (result.data?.needsConfirmation) {
    return { ok: true, message: `We’ve sent a confirmation link to ${parsed.data.email}. Open it to finish creating your account.` };
  }
  redirect("/dashboard?welcome=1");
}

export async function signOutAction(): Promise<void> {
  await getRepo().signOut();
  revalidatePath("/", "layout");
  redirect("/");
}

export async function forgotPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = emailSchema.safeParse(formData.get("email"));
  if (!parsed.success) return { error: "Enter a valid email address.", fieldErrors: { email: "Enter a valid email address." } };
  const result = await getRepo().requestPasswordReset(parsed.data);
  return result.ok ? { ok: true, message: result.message } : { error: result.error };
}

export async function resetPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const auth = await actionUser();
  if ("error" in auth) return { error: "Your reset link has expired. Request a new one." };
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  const parsed = passwordSchema.safeParse(password);
  if (!parsed.success) return { fieldErrors: { password: parsed.error.issues[0].message }, error: "Choose a stronger password." };
  if (password !== confirm) return { fieldErrors: { confirm: "Passwords don’t match." }, error: "Passwords don’t match." };
  const result = await getRepo().updatePassword(auth.user, parsed.data);
  return result.ok ? { ok: true, message: "Password updated. You’re signed in." } : { error: result.error };
}

export async function updateProfileAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const auth = await actionUser();
  if ("error" in auth) return { error: auth.error };
  const raw = formToObject(formData, ["full_name", "department", "year_of_study"]);
  const parsed = profileSchema.safeParse(raw);
  if (!parsed.success) return { error: "Check the highlighted fields.", fieldErrors: fieldErrors(parsed.error), values: raw };
  const result = await getRepo().updateProfile(auth.user, parsed.data);
  revalidatePath("/", "layout");
  if (!result.ok) return { error: result.error, values: raw };
  const next = formData.get("next");
  if (typeof next === "string" && next) redirect(safeNext(next));
  return { ok: true, message: result.message };
}
