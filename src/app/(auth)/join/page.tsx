import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser, safeNext } from "@/lib/auth";
import { getRepo } from "@/lib/data";
import { isDemoMode } from "@/lib/config";
import { Alert } from "@/components/Feedback";
import { AuthShell } from "../AuthShell";
import { JoinForm } from "./JoinForm";

export const metadata: Metadata = { title: "Join OFF-CUT" };

export default async function JoinPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  if (await getCurrentUser()) redirect(safeNext(sp.next));
  const settings = await getRepo().getSettings();
  return (
    <AuthShell quote={<>Pass it on. Pick it up. Make something.</>}>
      <p className="eyebrow">Join the community</p>
      <h1 style={{ margin: "8px 0 8px" }}>Create your account</h1>
      <p className="muted" style={{ marginBottom: 24 }}>Free for students. Takes about a minute.</p>
      {isDemoMode && (
        <div style={{ marginBottom: 16 }}>
          <Alert tone="info">Demo mode: your account is stored only on this demo server and may be reset.</Alert>
        </div>
      )}
      <JoinForm domains={settings.allowed_email_domains} />
      <p className="small muted" style={{ marginTop: 20 }}>
        Already have an account? <Link className="link" href="/sign-in">Sign in</Link>
      </p>
    </AuthShell>
  );
}
