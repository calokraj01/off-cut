"use client";

import Link from "next/link";
import { signUpAction } from "@/app/actions/auth";
import { initialFormState } from "@/app/actions/state";
import { Alert } from "@/components/Feedback";
import { Field } from "@/components/Field";
import { SubmitButton } from "@/components/SubmitButton";
import { useActionForm } from "@/components/useActionForm";
import { YEARS_OF_STUDY } from "@/lib/constants";

export function JoinForm({ domains }: { domains: string[] }) {
  const [state, onSubmit, pending] = useActionForm(signUpAction, initialFormState);
  const fe = state.fieldErrors ?? {};
  const v = state.values ?? {};
  if (state.ok) {
    return (
      <Alert tone="success">
        <strong>Check your inbox.</strong> {state.message}
      </Alert>
    );
  }
  return (
    <form onSubmit={onSubmit} className="stack" style={{ ["--gap" as string]: "16px" }} noValidate>
      {state.error && <Alert tone="error">{state.error}</Alert>}
      <Field id="full_name" label="Full name" required error={fe.full_name}>
        <input name="full_name" className="input" autoComplete="name" defaultValue={v.full_name} />
      </Field>
      <Field
        id="email"
        label="University email"
        required
        error={fe.email}
        hint={domains.length ? `Use your ${domains.map((d) => "@" + d).join(" or ")} address.` : "Use the email your university gave you."}
      >
        <input name="email" type="email" className="input" autoComplete="email" defaultValue={v.email} />
      </Field>
      <Field id="password" label="Password" required error={fe.password} hint="At least 8 characters.">
        <input name="password" type="password" className="input" autoComplete="new-password" minLength={8} />
      </Field>
      <div className="form-grid" style={{ gap: 16 }}>
        <Field id="department" label="Department / course" required error={fe.department}>
          <input name="department" className="input" placeholder="e.g. Product Design" defaultValue={v.department} />
        </Field>
        <Field id="year_of_study" label="Year of study" required error={fe.year_of_study}>
          <select name="year_of_study" className="select" defaultValue={v.year_of_study ?? ""}>
            <option value="" disabled>Choose…</option>
            {YEARS_OF_STUDY.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </Field>
      </div>
      <label className="check">
        <input type="checkbox" name="terms" aria-invalid={!!fe.terms} defaultChecked={v.terms === "on"} />
        <span className="small">
          I agree to the <Link href="/terms" className="link" target="_blank">terms and listing guidelines</Link> and the{" "}
          <Link href="/privacy" className="link" target="_blank">privacy policy</Link>.
        </span>
      </label>
      <SubmitButton pending={pending} className="btn btn--lg btn--block btn--accent" pendingLabel="Creating account…">Join OFF-CUT</SubmitButton>
    </form>
  );
}
