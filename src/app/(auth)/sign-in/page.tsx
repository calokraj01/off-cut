import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { demoSignInAction } from "@/app/actions/auth";
import { Alert } from "@/components/Feedback";
import { SubmitButton } from "@/components/SubmitButton";
import { getCurrentUser, safeNext } from "@/lib/auth";
import { isDemoMode } from "@/lib/config";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "@/lib/data/demo/store";
import { AuthShell } from "../AuthShell";
import { SignInForm } from "./SignInForm";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const next = sp.next ? safeNext(sp.next) : "";
  const current = await getCurrentUser();
  if (current) redirect(next || (current.role === "student" ? "/dashboard" : "/station"));
  return (
    <AuthShell>
      <p className="eyebrow">Welcome back</p>
      <h1 style={{ margin: "8px 0 24px" }}>Sign in</h1>
      <div className="stack" style={{ ["--gap" as string]: "16px" }}>
        {sp.reset && <Alert tone="success">Demo data has been reset.</Alert>}
        {sp.error === "link" && <Alert tone="error">That link is invalid or has expired. Please try again.</Alert>}
        <SignInForm next={next} />
        <p className="small muted">
          New here? <Link href={`/join${sp.next ? `?next=${encodeURIComponent(next)}` : ""}`} className="link">Join OFF-CUT</Link>
        </p>
      </div>

      {isDemoMode && (
        <section aria-labelledby="demo-h" style={{ marginTop: 32, paddingTop: 24, borderTop: "1.5px dashed var(--line-2)" }}>
          <h2 id="demo-h" className="h3">Try a demo account</h2>
          <p className="small muted" style={{ margin: "6px 0 14px" }}>
            Demo mode only. Every demo account uses the password <code className="kbd">{DEMO_PASSWORD}</code>.
          </p>
          <div className="demo-accounts">
            {DEMO_ACCOUNTS.map((a) => (
              <form key={a.email} action={demoSignInAction}>
                <input type="hidden" name="email" value={a.email} />
                <SubmitButton className="btn btn--quiet btn--block btn--sm" pendingLabel="Signing in…">
                  {a.label}
                </SubmitButton>
              </form>
            ))}
          </div>
        </section>
      )}
    </AuthShell>
  );
}
