"use client";

import { updateSettingsAction } from "@/app/actions/admin";
import { initialFormState } from "@/app/actions/state";
import { Alert } from "@/components/Feedback";
import { Field } from "@/components/Field";
import { SubmitButton } from "@/components/SubmitButton";
import { useActionForm } from "@/components/useActionForm";
import type { PlatformSettings } from "@/lib/types";

export function SettingsForm({ settings }: { settings: PlatformSettings }) {
  const [state, onSubmit, pending] = useActionForm(updateSettingsAction, initialFormState);
  return (
    <form onSubmit={onSubmit} className="panel form-grid">
      <label className="check span-all">
        <input type="checkbox" name="require_listing_approval" defaultChecked={settings.require_listing_approval} />
        <span><strong>Review new listings before they go live</strong><br /><span className="small muted">Station staff approve each listing in Listings & review.</span></span>
      </label>
      <Field id="pickup_window_days" label="Pickup window (days)" hint="How long a student has to collect after a reservation is confirmed. 1–14." error={state.fieldErrors?.pickup_window_days}>
        <input name="pickup_window_days" type="number" min={1} max={14} className="input" defaultValue={settings.pickup_window_days} />
      </Field>
      <Field
        id="allowed_email_domains"
        label="Allowed sign-up email domains"
        hint="Comma-separated, e.g. uni.ac.uk. Subdomains are allowed. Leave empty to allow any email."
        error={state.fieldErrors?.allowed_email_domains}
      >
        <input name="allowed_email_domains" className="input mono" defaultValue={settings.allowed_email_domains.join(", ")} />
      </Field>
      <Field id="station_notice" label="Station notice" hint="Shown on every student dashboard, e.g. holiday closures. Up to 280 characters." className="span-all">
        <textarea name="station_notice" className="textarea" rows={2} maxLength={280} defaultValue={settings.station_notice ?? ""} />
      </Field>
      <div className="span-all row" style={{ gap: 12 }}>
        <SubmitButton pending={pending} pendingLabel="Saving…">Save settings</SubmitButton>
      </div>
      {state.error && <div className="span-all"><Alert tone="error">{state.error}</Alert></div>}
      {state.ok && <div className="span-all"><Alert tone="success">{state.message ?? "Settings saved."}</Alert></div>}
    </form>
  );
}
