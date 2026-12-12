import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { AuthShell } from "../AuthShell";
import { ResetForm } from "./ResetForm";

export const metadata: Metadata = { title: "Choose a new password" };

/** Reached from the emailed reset link (via /auth/confirm), or from the profile page. */
export default async function ResetPage() {
  await requireUser("/reset-password");
  return (
    <AuthShell>
      <p className="eyebrow">Account help</p>
      <h1 style={{ margin: "8px 0 24px" }}>Choose a new password</h1>
      <ResetForm />
    </AuthShell>
  );
}
