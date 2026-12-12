"use client";

import { useState } from "react";
import { reserveAction } from "@/app/actions/reservations";
import { initialFormState } from "@/app/actions/state";
import { Alert } from "@/components/Feedback";
import { SubmitButton } from "@/components/SubmitButton";
import { useActionForm } from "@/components/useActionForm";
import { plural } from "@/lib/format";

export function ReserveForm({ materialId, max, unit, locationName }: { materialId: string; max: number; unit: string; locationName: string }) {
  const [state, onSubmit, pending] = useActionForm(reserveAction, initialFormState);
  const [qty, setQty] = useState(1);
  const clamp = (n: number) => Math.min(max, Math.max(1, Number.isFinite(n) ? Math.round(n) : 1));
  return (
    <form onSubmit={onSubmit} className="stack" style={{ ["--gap" as string]: "14px" }}>
      {state.error && <Alert tone="error">{state.error}</Alert>}
      <input type="hidden" name="material_id" value={materialId} />
      <div className="field">
        <label htmlFor="qty">How many {unit}?</label>
        <div className="qty">
          <button type="button" onClick={() => setQty((q) => clamp(q - 1))} disabled={qty <= 1} aria-label="Fewer">−</button>
          <input id="qty" name="quantity" type="number" inputMode="numeric" min={1} max={max} value={qty}
            onChange={(e) => setQty(clamp(Number(e.target.value)))} aria-describedby="qty-hint" />
          <button type="button" onClick={() => setQty((q) => clamp(q + 1))} disabled={qty >= max} aria-label="More">+</button>
        </div>
        <span id="qty-hint" className="hint">{max} {plural(max, unit)} available. Only take what you’ll use.</span>
      </div>
      <div className="field">
        <label htmlFor="note">Note for the lister <span className="muted">(optional)</span></label>
        <textarea id="note" name="note" className="textarea" style={{ minHeight: 70 }} maxLength={300} placeholder="What’s it for?" />
      </div>
      <SubmitButton pending={pending} className="btn btn--accent btn--lg btn--block" pendingLabel="Reserving…">
        Reserve {qty} {plural(qty, unit)}
      </SubmitButton>
      <p className="small muted">
        Your reservation is held straight away. Once it’s confirmed you’ll get a QR code to collect from <strong>{locationName}</strong>.
      </p>
    </form>
  );
}
