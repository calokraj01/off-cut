/**
 * Runtime configuration, read from environment variables.
 * Only NEXT_PUBLIC_* values are safe to expose to the browser.
 */

function clean(value: string | undefined): string | undefined {
  const v = value?.trim();
  return v ? v : undefined;
}

export const SUPABASE_URL = clean(process.env.NEXT_PUBLIC_SUPABASE_URL);
export const SUPABASE_ANON_KEY = clean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

/** True when both public Supabase values are present. Otherwise OFF-CUT runs in demo mode. */
export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
export const isDemoMode = !isSupabaseConfigured;

export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || null;

export const SITE_URL = (
  clean(process.env.NEXT_PUBLIC_SITE_URL) ??
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000")
).replace(/\/$/, "");

export const ANTHROPIC_API_KEY = clean(process.env.ANTHROPIC_API_KEY);
export const AI_MODEL = clean(process.env.AI_MODEL) ?? "claude-opus-5-5";
export const isAiEnabled = Boolean(ANTHROPIC_API_KEY);

/** Empty list = any email domain is accepted. */
export function isEmailDomainAllowed(email: string, allowed: string[]): boolean {
  if (allowed.length === 0) return true;
  const domain = email.split("@")[1]?.toLowerCase() ?? "";
  return allowed.some((d) => domain === d || domain.endsWith(`.${d}`));
}
