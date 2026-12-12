"use client";

import { useActionState } from "react";
import { forgotPasswordAction } from "@/app/actions/auth";
import { initialFormState } from "@/app/actions/state";
import { Alert } from "@/components/Feedback";
import { Field } from "@/components/Field";
import { SubmitButton } from "@/components/SubmitButton";

export function ForgotForm() {
  const [state, action] = useActionState(forgotPasswordAction, initialFormState);
  return (
    <form action={action} className="stack" style={{ ["--gap" as string]: "16px" }} noValidate>
      {state.error && <Alert tone="error">{state.error}</Alert>}
      {state.ok && <Alert tone="success">{state.message}</Alert>}
      <Field id="email" label="University email" required error={state.fieldErrors?.email}>
        <input name="email" type="email" className="input" autoComplete="email" />
      </Field>
      <SubmitButton className="btn btn--lg btn--block" pendingLabel="Sending…">Send reset link</SubmitButton>
    </form>
  );
}
