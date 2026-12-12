"use client";

import { updateProfileAction } from "@/app/actions/auth";
import { initialFormState } from "@/app/actions/state";
import { Alert } from "@/components/Feedback";
import { Field } from "@/components/Field";
import { SubmitButton } from "@/components/SubmitButton";
import { useActionForm } from "@/components/useActionForm";
import { YEARS_OF_STUDY } from "@/lib/constants";

export function ProfileForm({ values, next }: { values: Record<string, string>; next: string }) {
  const [state, onSubmit, pending] = useActionForm(updateProfileAction, initialFormState);
  const v = state.values ?? values;
  const fe = state.fieldErrors ?? {};
  return (
    <form onSubmit={onSubmit} className="stack" style={{ ["--gap" as string]: "16px" }} noValidate>
      {state.error && <Alert tone="error">{state.error}</Alert>}
      {state.ok && <Alert tone="success">{state.message}</Alert>}
      <input type="hidden" name="next" value={next} />
      <Field id="full_name" label="Full name" required error={fe.full_name}>
        <input name="full_name" className="input" defaultValue={v.full_name} autoComplete="name" />
      </Field>
      <Field id="department" label="Department / course" required error={fe.department}>
        <input name="department" className="input" defaultValue={v.department} />
      </Field>
      <Field id="year_of_study" label="Year of study" required error={fe.year_of_study}>
        <select name="year_of_study" className="select" defaultValue={v.year_of_study || ""}>
          <option value="" disabled>Choose…</option>
          {YEARS_OF_STUDY.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </Field>
      <div><SubmitButton pending={pending} pendingLabel="Saving…">Save profile</SubmitButton></div>
    </form>
  );
}
