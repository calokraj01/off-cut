"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signInAction } from "@/app/actions/auth";
import { initialFormState } from "@/app/actions/state";
import { Alert } from "@/components/Feedback";
import { SubmitButton } from "@/components/SubmitButton";

export function SignInForm({ next }: { next: string }) {
  const [state, action] = useActionState(signInAction, initialFormState);
  return (
    <form action={action} className="stack" style={{ ["--gap" as string]: "16px" }} noValidate>
      {state.error && <Alert tone="error">{state.error}</Alert>}
      <input type="hidden" name="next" value={next} />
      <div className="field">
        <label htmlFor="email">University email</label>
        <input id="email" name="email" type="email" autoComplete="email" required className="input" defaultValue={state.values?.email}
          aria-invalid={!!state.fieldErrors?.email} aria-describedby={state.fieldErrors?.email ? "email-err" : undefined} />
        {state.fieldErrors?.email && <span id="email-err" className="error">{state.fieldErrors.email}</span>}
      </div>
      <div className="field">
        <div className="row row--between">
          <label htmlFor="password" className="label">Password</label>
          <Link href="/forgot-password" className="small link">Forgot password?</Link>
        </div>
        <input id="password" name="password" type="password" autoComplete="current-password" required className="input"
          aria-invalid={!!state.fieldErrors?.password} />
        {state.fieldErrors?.password && <span className="error">{state.fieldErrors.password}</span>}
      </div>
      <SubmitButton className="btn btn--lg btn--block" pendingLabel="Signing in…">Sign in</SubmitButton>
    </form>
  );
}
