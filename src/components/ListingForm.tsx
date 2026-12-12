"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Eye, ImagePlus, Lightbulb, Pencil, Sparkles, X, MapPin } from "lucide-react";
import { saveMaterialAction, suggestAction, type Suggestion } from "@/app/actions/materials";
import { initialFormState } from "@/app/actions/state";
import { Alert } from "@/components/Feedback";
import { Field } from "@/components/Field";
import { SubmitButton } from "@/components/SubmitButton";
import { useActionForm } from "@/components/useActionForm";
import { Swatch } from "@/components/Swatch";
import { CATEGORIES, CONDITIONS, MAX_IMAGES, UNITS, categoryLabel, categoryShort, conditionLabel } from "@/lib/constants";
import { plural } from "@/lib/format";
import type { PickupLocation } from "@/lib/types";

export type ListingValues = {
  name: string;
  category: string;
  description: string;
  quantity: string;
  unit: string;
  dimensions: string;
  condition: string;
  pickup_location_id: string;
  available_until: string;
  notes: string;
  keywords: string;
};

const EMPTY: ListingValues = {
  name: "", category: "", description: "", quantity: "1", unit: "sheets", dimensions: "", condition: "",
  pickup_location_id: "", available_until: "", notes: "", keywords: "",
};

export function ListingForm({
  id,
  initial,
  existingImages = [],
  locations,
  aiEnabled,
  requireApproval,
}: {
  id?: string;
  initial?: Partial<ListingValues>;
  existingImages?: string[];
  locations: PickupLocation[];
  aiEnabled: boolean;
  requireApproval: boolean;
}) {
  const [state, onSubmit, pending] = useActionForm(saveMaterialAction, initialFormState);
  const [v, setV] = useState<ListingValues>({ ...EMPTY, pickup_location_id: locations[0]?.id ?? "", ...initial });
  const [step, setStep] = useState<"edit" | "preview">("edit");
  const [kept, setKept] = useState<string[]>(existingImages);
  const [files, setFiles] = useState<File[]>([]);
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null);
  const [suggesting, startSuggest] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);
  const top = useRef<HTMLDivElement>(null);

  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  // Server rejected the submission: go back to editing and show why.
  const [seenState, setSeenState] = useState(state);
  if (seenState !== state) {
    setSeenState(state);
    if (state.error) setStep("edit");
  }
  useEffect(() => {
    if (state.error) top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [state]);

  const errors = { ...state.fieldErrors, ...localErrors };
  const set = (k: keyof ListingValues) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setV((prev) => ({ ...prev, [k]: e.target.value }));

  function syncInput(next: File[]) {
    setFiles(next);
    if (fileInput.current) {
      const dt = new DataTransfer();
      next.forEach((f) => dt.items.add(f));
      fileInput.current.files = dt.files;
    }
  }

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []);
    const room = MAX_IMAGES - kept.length - files.length;
    const problems: string[] = [];
    const ok = picked.filter((f) => {
      if (!["image/jpeg", "image/png", "image/webp"].includes(f.type)) { problems.push(`${f.name}: use JPEG, PNG or WebP`); return false; }
      if (f.size > 5 * 1024 * 1024) { problems.push(`${f.name}: larger than 5 MB`); return false; }
      return true;
    });
    if (ok.length > room) problems.push(`You can add ${MAX_IMAGES} photos in total.`);
    syncInput([...files, ...ok.slice(0, Math.max(0, room))]);
    setLocalErrors((p) => ({ ...p, images: problems.join(" · ") }));
  }

  function validate(): boolean {
    const e: Record<string, string> = {};
    if (v.name.trim().length < 3) e.name = "Give it a name (at least 3 characters).";
    if (!v.category) e.category = "Choose a category.";
    if (v.description.trim().length < 10) e.description = "Describe it in at least 10 characters.";
    const q = Number(v.quantity);
    if (!Number.isInteger(q) || q < (id ? 0 : 1) || q > 500) e.quantity = id ? "Enter a whole number from 0 to 500." : "Enter a whole number from 1 to 500.";
    if (!v.condition) e.condition = "Choose a condition.";
    if (!v.pickup_location_id) e.pickup_location_id = "Choose a pickup location.";
    setLocalErrors(e);
    return Object.keys(e).length === 0;
  }

  function suggest(useAi: boolean) {
    startSuggest(async () => setSuggestion(await suggestAction({ name: v.name, description: v.description, useAi })));
  }

  const location = locations.find((l) => l.id === v.pickup_location_id);
  const totalImages = kept.length + files.length;
  const allPreviewImages = [...kept, ...previews];

  return (
    <form onSubmit={onSubmit} noValidate>
      <div ref={top} style={{ scrollMarginTop: 100 }} />
      {id && <input type="hidden" name="id" value={id} />}
      {kept.map((u) => <input key={u} type="hidden" name="keep_image" value={u} />)}
      {/* Values are mirrored as hidden inputs so the preview step submits exactly what is shown. */}
      {step === "preview" && (Object.keys(v) as (keyof ListingValues)[]).map((k) => <input key={k} type="hidden" name={k} value={v[k]} />)}

      <ol className="row" aria-label="Steps" style={{ listStyle: "none", padding: 0, margin: "0 0 24px", gap: 8 }}>
        <li className={`badge ${step === "edit" ? "badge--ink" : "badge--neutral"} badge--plain`}>1 · Details</li>
        <li className={`badge ${step === "preview" ? "badge--ink" : "badge--neutral"} badge--plain`}>2 · Preview & publish</li>
      </ol>

      {state.error && <div style={{ marginBottom: 20 }}><Alert tone="error">{state.error}</Alert></div>}

      {/* ── Step 1: details ─────────────────────────────── */}
      <div hidden={step !== "edit"} className="split">
        <div className="stack" style={{ ["--gap" as string]: "22px" }}>
          <section className="panel stack" style={{ ["--gap" as string]: "18px" }}>
            <h2 className="h3">What is it?</h2>
            <Field id="name" label="Material name" required error={errors.name} hint="Be specific: “5 mm foam board, white” beats “board”.">
              <input name={step === "edit" ? "name" : undefined} className="input" value={v.name} onChange={set("name")} maxLength={80} />
            </Field>
            <Field id="description" label="Description" required error={errors.description} hint="Where it came from, what state it’s in, anything a maker should know.">
              <textarea name={step === "edit" ? "description" : undefined} className="textarea" value={v.description} onChange={set("description")} maxLength={1200} />
            </Field>

            <div className="panel" style={{ background: "var(--paper)", padding: 14 }}>
              <div className="row row--between" style={{ gap: 8 }}>
                <span className="small row" style={{ gap: 6 }}><Lightbulb size={15} aria-hidden="true" /> Need help with category and keywords?</span>
                <div className="row" style={{ gap: 6 }}>
                  <button type="button" className="btn btn--sm btn--quiet" onClick={() => suggest(false)} disabled={suggesting}>Suggest from keywords</button>
                  {aiEnabled && (
                    <button type="button" className="btn btn--sm btn--quiet" onClick={() => suggest(true)} disabled={suggesting}>
                      <Sparkles aria-hidden="true" /> Ask AI
                    </button>
                  )}
                </div>
              </div>
              {suggesting && <p className="small muted" style={{ marginTop: 10 }}><span className="spinner" aria-hidden="true" /> Thinking…</p>}
              {suggestion && !suggesting && (
                <div style={{ marginTop: 12 }} className="stack" aria-live="polite">
                  {suggestion.error ? (
                    <p className="small" style={{ color: "var(--red)" }}>{suggestion.error}</p>
                  ) : (
                    <>
                      <p className="small muted">
                        {suggestion.source === "ai"
                          ? "AI suggestion — not verified. Check it, edit it, or ignore it. Nothing is saved until you publish."
                          : "Suggestion based on the words you used. Check it before applying."}
                      </p>
                      {suggestion.category && (
                        <div className="row" style={{ gap: 8 }}>
                          <span className="small">Category: <strong>{categoryLabel(suggestion.category)}</strong></span>
                          <button type="button" className="btn btn--sm btn--quiet" onClick={() => setV((p) => ({ ...p, category: suggestion.category! }))}>Use</button>
                        </div>
                      )}
                      {suggestion.keywords.length > 0 && (
                        <div className="row" style={{ gap: 8 }}>
                          <span className="small">Keywords: {suggestion.keywords.join(", ")}</span>
                          <button type="button" className="btn btn--sm btn--quiet"
                            onClick={() => setV((p) => ({ ...p, keywords: Array.from(new Set([...p.keywords.split(",").map((s) => s.trim()).filter(Boolean), ...suggestion.keywords])).slice(0, 8).join(", ") }))}>
                            Add
                          </button>
                        </div>
                      )}
                      {suggestion.description && suggestion.description !== v.description && (
                        <div>
                          <p className="small">Tidied description:</p>
                          <p className="small" style={{ background: "var(--sheet)", border: "1px solid var(--line)", padding: 10, margin: "6px 0" }}>{suggestion.description}</p>
                          <button type="button" className="btn btn--sm btn--quiet" onClick={() => setV((p) => ({ ...p, description: suggestion.description! }))}>Use this wording</button>
                        </div>
                      )}
                      {!suggestion.category && suggestion.keywords.length === 0 && <p className="small muted">No suggestion — fill these in yourself.</p>}
                    </>
                  )}
                </div>
              )}
            </div>

            <div className="form-grid">
              <Field id="category" label="Category" required error={errors.category}>
                <select name={step === "edit" ? "category" : undefined} className="select" value={v.category} onChange={set("category")}>
                  <option value="" disabled>Choose…</option>
                  {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                </select>
              </Field>
              <Field id="condition" label="Condition" required error={errors.condition} hint={CONDITIONS.find((c) => c.id === v.condition)?.hint}>
                <select name={step === "edit" ? "condition" : undefined} className="select" value={v.condition} onChange={set("condition")}>
                  <option value="" disabled>Choose…</option>
                  {CONDITIONS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                </select>
              </Field>
            </div>
            <Field id="keywords" label="Search keywords" hint="Optional, comma-separated. Other names people might search for." error={errors.keywords}>
              <input name={step === "edit" ? "keywords" : undefined} className="input" value={v.keywords} onChange={set("keywords")} placeholder="foamcore, kapa, white" />
            </Field>
          </section>

          <section className="panel stack" style={{ ["--gap" as string]: "18px" }}>
            <h2 className="h3">How much, how big?</h2>
            <div className="form-grid">
              <Field id="quantity" label="Quantity" required error={errors.quantity}>
                <input name={step === "edit" ? "quantity" : undefined} type="number" inputMode="numeric" min={id ? 0 : 1} max={500} className="input" value={v.quantity} onChange={set("quantity")} />
              </Field>
              <Field id="unit" label="Unit" required error={errors.unit}>
                <select name={step === "edit" ? "unit" : undefined} className="select" value={v.unit} onChange={set("unit")}>
                  {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                </select>
              </Field>
            </div>
            <Field id="dimensions" label="Dimensions / size" hint="Optional but helpful, e.g. “A1 · 5 mm” or “approx. 300 × 450 mm”." error={errors.dimensions}>
              <input name={step === "edit" ? "dimensions" : undefined} className="input" value={v.dimensions} onChange={set("dimensions")} maxLength={80} />
            </Field>
          </section>

          <section className="panel stack" style={{ ["--gap" as string]: "14px" }}>
            <div className="row row--between">
              <h2 className="h3">Photos</h2>
              <span className="small muted">{totalImages}/{MAX_IMAGES} · JPEG, PNG or WebP · max 5 MB each</span>
            </div>
            <div className="gallery__thumbs" style={{ gap: 10 }}>
              {kept.map((u) => (
                <div key={u} style={{ position: "relative" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={u} alt="Existing photo" style={{ width: 110, height: 82, objectFit: "cover", border: "1px solid var(--line)", borderRadius: 3 }} />
                  <button type="button" className="icon-btn" aria-label="Remove photo" onClick={() => setKept((k) => k.filter((x) => x !== u))}
                    style={{ position: "absolute", top: 2, right: 2, width: 28, height: 28, background: "var(--sheet)" }}><X aria-hidden="true" /></button>
                </div>
              ))}
              {previews.map((u, i) => (
                <div key={u} style={{ position: "relative" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={u} alt={`New photo ${i + 1}`} style={{ width: 110, height: 82, objectFit: "cover", border: "1px solid var(--line)", borderRadius: 3 }} />
                  <button type="button" className="icon-btn" aria-label={`Remove new photo ${i + 1}`} onClick={() => syncInput(files.filter((_, j) => j !== i))}
                    style={{ position: "absolute", top: 2, right: 2, width: 28, height: 28, background: "var(--sheet)" }}><X aria-hidden="true" /></button>
                </div>
              ))}
              {totalImages < MAX_IMAGES && (
                <label htmlFor="images-input" className="btn btn--quiet" style={{ width: 110, height: 82, flexDirection: "column", gap: 4 }}>
                  <ImagePlus aria-hidden="true" />
                  <span className="small">Add photo</span>
                </label>
              )}
            </div>
            {/* Always mounted so selected files survive re-renders and are submitted with the form. */}
            <input id="images-input" ref={fileInput} type="file" name="images" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={onPick} tabIndex={totalImages < MAX_IMAGES ? 0 : -1} />
            {errors.images && <span className="error small" style={{ color: "var(--red)" }}>{errors.images}</span>}
            <p className="small muted">Photograph it flat, in daylight, with something for scale. No people in shot.</p>
          </section>
        </div>

        <div className="stack" style={{ ["--gap" as string]: "22px" }}>
          <section className="panel stack" style={{ ["--gap" as string]: "18px" }}>
            <h2 className="h3">Pickup & availability</h2>
            <Field id="pickup_location_id" label="Pickup location" required error={errors.pickup_location_id} hint="Where you’ll drop it off, and where it will be collected.">
              <select name={step === "edit" ? "pickup_location_id" : undefined} className="select" value={v.pickup_location_id} onChange={set("pickup_location_id")}>
                <option value="" disabled>Choose…</option>
                {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </Field>
            {location && <p className="small muted row" style={{ gap: 6 }}><MapPin size={14} aria-hidden="true" /> {location.location_details} {location.opening_hours && `· ${location.opening_hours}`}</p>}
            <Field id="available_until" label="Available until" hint="Optional. Leave empty if there’s no deadline." error={errors.available_until}>
              <input name={step === "edit" ? "available_until" : undefined} type="date" className="input" value={v.available_until} onChange={set("available_until")} />
            </Field>
            <Field id="notes" label="Additional notes" hint="Optional. E.g. “two sheets have a pencil grid on the back”." error={errors.notes}>
              <textarea name={step === "edit" ? "notes" : undefined} className="textarea" style={{ minHeight: 80 }} value={v.notes} onChange={set("notes")} maxLength={400} />
            </Field>
          </section>
          <button type="button" className="btn btn--lg btn--block" onClick={() => { if (validate()) { setStep("preview"); top.current?.scrollIntoView({ block: "start" }); } else top.current?.scrollIntoView({ behavior: "smooth" }); }}>
            <Eye aria-hidden="true" /> Preview listing
          </button>
          {Object.keys(localErrors).filter((k) => k !== "images" && localErrors[k]).length > 0 && (
            <Alert tone="error">Some details need attention — see the highlighted fields.</Alert>
          )}
        </div>
      </div>

      {/* ── Step 2: preview ─────────────────────────────── */}
      {step === "preview" && (
        <div className="split fade-in">
          <div className="stack" style={{ ["--gap" as string]: "20px" }}>
            <Alert tone="info">This is how other students will see your listing. Check the details are accurate — you’re the one who knows the material.</Alert>
            <article className="panel" style={{ padding: 0, overflow: "hidden" }}>
              <div style={{ aspectRatio: "16/9", background: "var(--paper-2)", borderBottom: "1px solid var(--line)" }}>
                {allPreviewImages[0] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={allPreviewImages[0]} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                ) : (
                  <Swatch category={v.category} />
                )}
              </div>
              <div style={{ padding: 20 }} className="stack">
                <p className="eyebrow">{categoryShort(v.category)}</p>
                <h2 style={{ fontSize: "var(--step-3)" }}>{v.name}</h2>
                <p style={{ whiteSpace: "pre-line", color: "var(--ink-2)" }}>{v.description}</p>
                <dl className="spec-table">
                  <dt>Quantity</dt><dd>{v.quantity} {plural(Number(v.quantity), v.unit)}</dd>
                  <dt>Size</dt><dd>{v.dimensions || "Not specified"}</dd>
                  <dt>Condition</dt><dd>{conditionLabel(v.condition)}</dd>
                  <dt>Pickup</dt><dd>{location?.name}</dd>
                  <dt>Until</dt><dd>{v.available_until || "No end date"}</dd>
                  {v.notes && (<><dt>Notes</dt><dd>{v.notes}</dd></>)}
                  {v.keywords && (<><dt>Keywords</dt><dd>{v.keywords}</dd></>)}
                </dl>
                {allPreviewImages.length > 1 && <p className="small muted">+ {allPreviewImages.length - 1} more photo{allPreviewImages.length > 2 ? "s" : ""}</p>}
              </div>
            </article>
          </div>
          <div className="stack reserve-box" style={{ ["--gap" as string]: "12px" }}>
            <section className="panel stack">
              <h2 className="h3">Ready to {id ? "save" : "publish"}?</h2>
              <p className="small muted">
                {id ? "Your changes go live straight away." : requireApproval ? "The station team reviews new listings before they appear." : "It will be visible to other students straight away."}{" "}
                Bring the material to <strong>{location?.name}</strong> so it can be shelved.
              </p>
              <SubmitButton pending={pending} className="btn btn--accent btn--lg btn--block" pendingLabel={id ? "Saving…" : "Publishing…"}>
                {id ? "Save changes" : "Publish listing"}
              </SubmitButton>
              <button type="button" className="btn btn--quiet btn--block" onClick={() => setStep("edit")}>
                <Pencil aria-hidden="true" /> Back to editing
              </button>
            </section>
          </div>
        </div>
      )}
    </form>
  );
}
