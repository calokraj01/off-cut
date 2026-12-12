import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { isSupabaseConfigured } from "@/lib/config";
import { safeNext } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/data/supabase/server";

/** Landing point for Supabase email links (sign-up confirmation and password recovery). */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const next = safeNext(url.searchParams.get("next"));
  if (!isSupabaseConfigured) return NextResponse.redirect(new URL("/sign-in", url));

  const supabase = await createSupabaseServerClient();
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const code = url.searchParams.get("code");

  let ok = false;
  if (tokenHash && type) {
    ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type })).error;
  } else if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  }
  const dest = type === "recovery" ? "/reset-password" : next;
  return NextResponse.redirect(new URL(ok ? dest : "/sign-in?error=link", url));
}
