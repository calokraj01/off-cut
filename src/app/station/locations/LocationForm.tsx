"use client";

import { Trash2 } from "lucide-react";
import { deleteLocationAction, saveLocationAction } from "@/app/actions/admin";
import { initialFormState } from "@/app/actions/state";
import { ActionButton } from "@/components/ActionButton";
import { Alert } from "@/components/Feedback";
import { Field } from "@/components/Field";
import { SubmitButton } from "@/components/SubmitButton";
import { useActionForm } from "@/components/useActionForm";
import type { PickupLocation } from "@/lib/types";

export function LocationForm({ location, canDelete = false }: { location?: PickupLocation; canDelete?: boolean }) {
  const [state, onSubmit, pending] = useActionForm(saveLocationAction, initialFormState);
  const k = location?.id ?? "new";
  return (
    <section className="panel" aria-label={location ? location.name : "Add a location"}>
      <div className="panel__head">
        <h2>{location ? location.name : "Add a location"}</h2>
        {location && !location.is_active && <span className="badge badge--neutral">Inactive</span>}
      </div>
      <form onSubmit={onSubmit} className="form-grid" key={state.ok && !location ? state.message : undefined}>
        {location && <input type="hidden" name="id" value={location.id} />}
        <Field id={`name-${k}`} label="Name" required error={state.fieldErrors?.name}>
          <input name="name" className="input" defaultValue={location?.name} maxLength={80} />
        </Field>
        <Field id={`details-${k}`} label="Where exactly" hint="Building, floor, room.">
          <input name="location_details" className="input" defaultValue={location?.location_details} maxLength={200} />
        </Field>
        <Field id={`hours-${k}`} label="Opening hours">
          <input name="opening_hours" className="input" defaultValue={location?.opening_hours ?? ""} maxLength={80} placeholder="Mon–Fri 10:00–16:00" />
        </Field>
        <Field id={`desc-${k}`} label="Description" className="span-all">
          <textarea name="description" className="textarea" rows={2} defaultValue={location?.description} maxLength={400} />
        </Field>
        <label className="check span-all">
          <input type="checkbox" name="is_active" defaultChecked={location?.is_active ?? true} />
          <span>Active: students can choose this location for new listings</span>
        </label>
        <div className="row span-all" style={{ gap: 8 }}>
          <SubmitButton pending={pending} className="btn btn--sm" pendingLabel="Saving…">{location ? "Save changes" : "Add location"}</SubmitButton>
          {location && canDelete && (
            <ActionButton
              action={deleteLocationAction}
              fields={{ id: location.id }}
              className="btn btn--sm btn--quiet"
              confirm={{ title: `Delete ${location.name}?`, body: "Only possible when no listing uses it. Otherwise, mark it inactive.", confirmLabel: "Delete", danger: true }}
            >
              <Trash2 aria-hidden="true" /> Delete
            </ActionButton>
          )}
        </div>
        {state.error && <div className="span-all"><Alert tone="error">{state.error}</Alert></div>}
        {state.ok && <div className="span-all"><Alert tone="success">{state.message ?? "Saved."}</Alert></div>}
      </form>
    </section>
  );
}
