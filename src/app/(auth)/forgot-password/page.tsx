import type { Metadata } from "next";
import Link from "next/link";
import { isDemoMode } from "@/lib/config";
import { Alert } from "@/components/Feedback";
import { AuthShell } from "../AuthShell";
import { ForgotForm } from "./ForgotForm";

export const metadata: Metadata = { title: "Reset your password" };

export default function ForgotPage() {
  return (
    <AuthShell>
      <p className="eyebrow">Account help</p>
      <h1 style={{ margin: "8px 0 8px" }}>Forgot your password?</h1>
      <p className="muted" style={{ marginBottom: 24 }}>Enter your university email and we’ll send you a link to choose a new one.</p>
      {isDemoMode && (
        <div style={{ marginBottom: 16 }}>
          <Alert tone="info">Demo mode can’t send emails. Demo accounts use the password shown on the sign-in page.</Alert>
        </div>
      )}
      <ForgotForm />
      <p className="small muted" style={{ marginTop: 20 }}>
        Remembered it? <Link href="/sign-in" className="link">Back to sign in</Link>
      </p>
    </AuthShell>
  );
}
