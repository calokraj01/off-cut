"use client";

import { useActionState } from "react";
import { updateInventoryAction } from "@/app/actions/admin";
import { initialFormState } from "@/app/actions/state";
import { SubmitButton } from "@/components/SubmitButton";

export function InventoryRow({ id, quantity, unit, storage }: { id: string; quantity: number; unit: string; storage: string | null }) {
  const [state, action] = useActionState(updateInventoryAction, initialFormState);
  return (
    <form action={action} className="row" style={{ gap: 8, flexWrap: "wrap" }}>
      <input type="hidden" name="id" value={id} />
      <label className="sr-only" htmlFor={`q-${id}`}>Quantity ({unit})</label>
      <input id={`q-${id}`} name="quantity" type="number" min={0} max={500} defaultValue={quantity} className="input" style={{ width: 84 }} />
      <span className="small muted">{unit}</span>
      <label className="sr-only" htmlFor={`s-${id}`}>Shelf / storage location</label>
      <input id={`s-${id}`} name="storage_location" defaultValue={storage ?? ""} placeholder="Shelf e.g. B2" className="input mono" style={{ width: 120 }} maxLength={60} />
      <SubmitButton className="btn btn--sm">Save</SubmitButton>
      {state.error && <span role="alert" className="small" style={{ color: "var(--red)" }}>{state.error}</span>}
      {state.ok && <span role="status" className="small" style={{ color: "var(--mat)" }}>Saved</span>}
    </form>
  );
}
