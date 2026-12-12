"use client";

import Link from "next/link";
import { useActionState } from "react";
import { resetPasswordAction } from "@/app/actions/auth";
import { initialFormState } from "@/app/actions/state";
import { Alert } from "@/components/Feedback";
import { Field } from "@/components/Field";
import { SubmitButton } from "@/components/SubmitButton";

export function ResetForm() {
  const [state, action] = useActionState(resetPasswordAction, initialFormState);
  if (state.ok) {
    return (
      <div className="stack">
        <Alert tone="success">{state.message}</Alert>
        <Link href="/dashboard" className="btn">Go to dashboard</Link>
      </div>
    );
  }
  return (
    <form action={action} className="stack" style={{ ["--gap" as string]: "16px" }} noValidate>
      {state.error && <Alert tone="error">{state.error}</Alert>}
      <Field id="password" label="New password" required error={state.fieldErrors?.password} hint="At least 8 characters.">
        <input name="password" type="password" className="input" autoComplete="new-password" />
      </Field>
      <Field id="confirm" label="Repeat new password" required error={state.fieldErrors?.confirm}>
        <input name="confirm" type="password" className="input" autoComplete="new-password" />
      </Field>
      <SubmitButton className="btn btn--lg btn--block" pendingLabel="Saving…">Update password</SubmitButton>
    </form>
  );
}
