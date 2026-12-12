import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Check, Clock, MapPin, X } from "lucide-react";
import { ActionButton } from "@/components/ActionButton";
import { Alert } from "@/components/Feedback";
import { QrCode } from "@/components/QrCode";
import { ReservationStatusBadge, SampleBadge } from "@/components/Status";
import { MaterialImage } from "@/components/Swatch";
import { cancelReservationAction, confirmReservationAction, completePickupAction, markReadyAction } from "@/app/actions/reservations";
import { requireUser } from "@/lib/auth";
import { SITE_URL } from "@/lib/config";
import { ACTIVE_RESERVATION_STATUSES, categoryShort } from "@/lib/constants";
import { getRepo } from "@/lib/data";
import { catalogueRef, formatDateTime, formatPickupCode, plural, timeUntil } from "@/lib/format";
import { isStaff } from "@/lib/roles";
import type { Reservation } from "@/lib/types";

export const metadata: Metadata = { title: "Reservation" };

function steps(r: Reservation) {
  const order = ["pending", "confirmed", "ready_for_pickup", "collected"] as const;
  const idx = order.indexOf(r.status as (typeof order)[number]);
  const at = [r.reserved_at, r.confirmed_at, r.ready_at, r.collected_at];
  const labels = ["Reserved — quantity held", "Confirmed — pickup code issued", "Ready in the pickup rack", "Collected"];
  return labels.map((label, i) => ({
    label,
    when: at[i],
    state: idx === -1 ? (at[i] ? "done" : "todo") : i < idx || (i === idx && r.status === "collected") ? "done" : i === idx ? "current" : "todo",
  }));
}

export default async function ReservationPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const user = await requireUser(`/reservations/${id}`);
  const repo = getRepo();
  await repo.expireOverdue();
  const r = await repo.getReservation(user, id);
  if (!r) notFound();
  const isRequester = r.requester_id === user.id;
  const isOwner = r.owner_id === user.id;
  const staff = isStaff(user.role);
  const pass = isRequester ? await repo.getPickupPass(user, id) : null;
  const active = ACTIVE_RESERVATION_STATUSES.includes(r.status);
  const loc = r.material?.pickup_location;
  const unit = r.material?.unit ?? "";

  return (
    <div className="container page">
      <Link href={isRequester ? "/activity?tab=reservations" : isOwner ? "/activity?tab=listings" : "/station/reservations"} className="link-arrow small" style={{ borderBottom: 0, marginBottom: 20 }}>
        <ArrowLeft aria-hidden="true" /> Back
      </Link>

      {sp.reserved && (
        <div style={{ marginBottom: 20 }}>
          <Alert tone="success">
            <strong>Reserved.</strong> {r.quantity} {plural(r.quantity, unit)} {r.quantity === 1 ? "is" : "are"} held for you. You’ll be notified when it’s confirmed and your pickup code is ready.
          </Alert>
        </div>
      )}

      <header className="page-head">
        <div>
          <p className="eyebrow">Reservation <span className="mono">{catalogueRef(r.id, "RES")}</span></p>
          <h1>{r.material?.name ?? "Material"}</h1>
          <div className="row" style={{ gap: 8, marginTop: 12 }}>
            <ReservationStatusBadge status={r.status} />
            {r.material?.is_sample && <SampleBadge />}
            <span className="small muted">{r.quantity} {plural(r.quantity, unit)} · reserved {formatDateTime(r.reserved_at)}</span>
          </div>
        </div>
      </header>

      <div className="split">
        <div className="stack" style={{ ["--gap" as string]: "24px" }}>
          {isRequester && (
            pass ? (
              <section className="pass" aria-labelledby="pass-h">
                <div className="pass__top">
                  <span id="pass-h" style={{ fontWeight: 700 }}>OFF-CUT pickup pass</span>
                  <ReservationStatusBadge status={r.status} />
                </div>
                <div className="pass__body">
                  <QrCode value={`${SITE_URL}/station/verify?t=${pass.qr_token}`} label={`QR code for pickup code ${formatPickupCode(pass.pickup_code)}`} />
                  <div>
                    <p className="eyebrow">Short code</p>
                    <p className="pass__code" aria-label={`Pickup code ${pass.pickup_code.split("").join(" ")}`}>{formatPickupCode(pass.pickup_code)}</p>
                  </div>
                </div>
                <div className="pass__perf" aria-hidden="true" />
                <div className="pass__body" style={{ textAlign: "left", justifyItems: "stretch", gap: 10 }}>
                  <p className="row" style={{ gap: 8 }}><MapPin size={16} aria-hidden="true" /> <strong>{loc?.name}</strong></p>
                  {loc?.location_details && <p className="small muted">{loc.location_details}</p>}
                  {loc?.opening_hours && <p className="small row" style={{ gap: 8 }}><Clock size={14} aria-hidden="true" /> {loc.opening_hours}</p>}
                  {r.pickup_deadline && (
                    <p className="small">Collect by <strong>{formatDateTime(r.pickup_deadline)}</strong> ({timeUntil(r.pickup_deadline)}). After that it goes back on the shelf.</p>
                  )}
                </div>
              </section>
            ) : (
              <section className="panel">
                <h2 className="h3" style={{ marginBottom: 6 }}>
                  {r.status === "pending" ? "Waiting for confirmation" : r.status === "collected" ? "Collected — enjoy making" : r.status === "cancelled" ? "Cancelled" : "Expired"}
                </h2>
                <p className="muted small">
                  {r.status === "pending" && "The lister or station team will confirm shortly. Your QR code and pickup code appear here once it’s confirmed."}
                  {r.status === "collected" && `Collected ${formatDateTime(r.collected_at)}. When you’re finished, list what’s left so it keeps moving.`}
                  {r.status === "cancelled" && `Cancelled ${formatDateTime(r.cancelled_at)}${r.cancel_reason ? ` — “${r.cancel_reason}”` : ""}. The quantity was released.`}
                  {r.status === "expired" && "It wasn’t collected before the pickup deadline, so the quantity went back on the shelf."}
                </p>
                {r.status === "collected" && <Link href="/list" className="btn btn--sm" style={{ marginTop: 12 }}>Pass on leftovers</Link>}
                {["cancelled", "expired"].includes(r.status) && <Link href={`/materials/${r.material_id}`} className="btn btn--sm btn--quiet" style={{ marginTop: 12 }}>View material</Link>}
              </section>
            )
          )}

          <section className="panel" aria-labelledby="pi-h">
            <h2 id="pi-h" className="h3" style={{ marginBottom: 14 }}>Pickup instructions</h2>
            <ol className="small" style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 8, color: "var(--ink-2)" }}>
              <li>Wait for the confirmation notification — the pickup code appears on this page.</li>
              <li>Go to <strong>{loc?.name ?? "the OFF-CUT Station"}</strong>{loc?.opening_hours ? ` (${loc.opening_hours})` : ""}.</li>
              <li>Show the QR code, or read out the short code. Staff will check it and hand the material over.</li>
              <li>Can’t make it? Cancel here so someone else can have it.</li>
            </ol>
          </section>

          <section className="panel" aria-labelledby="tl-h">
            <h2 id="tl-h" className="h3" style={{ marginBottom: 14 }}>Progress</h2>
            <ol className="timeline">
              {steps(r).map((s) => (
                <li key={s.label} data-state={s.state}>
                  <span className="timeline__dot">{s.state === "done" && <Check aria-hidden="true" />}</span>
                  <div>
                    <div style={{ fontWeight: 600 }}>{s.label}</div>
                    {s.when && <div className="small muted">{formatDateTime(s.when)}</div>}
                  </div>
                </li>
              ))}
              {(r.status === "cancelled" || r.status === "expired") && (
                <li data-state="current">
                  <span className="timeline__dot"><X aria-hidden="true" /></span>
                  <div>
                    <div style={{ fontWeight: 600 }}>{r.status === "cancelled" ? "Cancelled" : "Expired"}</div>
                    <div className="small muted">{formatDateTime(r.cancelled_at)}</div>
                  </div>
                </li>
              )}
            </ol>
          </section>
        </div>

        <aside className="stack reserve-box" style={{ ["--gap" as string]: "16px" }}>
          <Link href={`/materials/${r.material_id}`} className="mcard" style={{ flexDirection: "row" }}>
            <div style={{ width: 120, flex: "none", borderRight: "1px solid var(--line)" }}>
              <MaterialImage images={r.material?.images ?? []} category={r.material?.category ?? "other"} alt={r.material?.name ?? ""} />
            </div>
            <div className="mcard__body">
              <span className="mcard__cat">{categoryShort(r.material?.category ?? "other")}</span>
              <span className="mcard__title" style={{ fontSize: "1rem" }}>{r.material?.name}</span>
              <span className="small muted">{r.material?.dimensions}</span>
            </div>
          </Link>

          <section className="panel">
            <dl className="spec-table">
              <dt>Quantity</dt><dd>{r.quantity} {plural(r.quantity, unit)}</dd>
              <dt>Requested by</dt><dd>{isRequester ? "You" : r.requester?.display_name}</dd>
              <dt>Listed by</dt><dd>{isOwner ? "You" : r.owner?.display_name}</dd>
              {r.note && (<><dt>Note</dt><dd>“{r.note}”</dd></>)}
              {r.pickup_deadline && active && (<><dt>Deadline</dt><dd>{formatDateTime(r.pickup_deadline)}</dd></>)}
              {staff && r.material?.storage_location && (<><dt>Shelf</dt><dd className="mono">{r.material.storage_location}</dd></>)}
            </dl>
          </section>

          {active && (
            <section className="panel stack" style={{ ["--gap" as string]: "10px" }}>
              <h2 className="h3">Actions</h2>
              <div className="row" style={{ gap: 8 }}>
                {r.status === "pending" && (isOwner || staff) && (
                  <ActionButton action={confirmReservationAction} fields={{ id: r.id, material_id: r.material_id }} className="btn btn--sm btn--mat">
                    <Check aria-hidden="true" /> Confirm & issue code
                  </ActionButton>
                )}
                {r.status === "confirmed" && staff && (
                  <ActionButton action={markReadyAction} fields={{ id: r.id }} className="btn btn--sm btn--quiet">Mark ready for pickup</ActionButton>
                )}
                {(r.status === "confirmed" || r.status === "ready_for_pickup") && staff && (
                  <ActionButton action={completePickupAction} fields={{ id: r.id, material_id: r.material_id }} className="btn btn--sm btn--mat"
                    confirm={{ title: "Complete handover?", body: "Only do this once the student has the material in hand. Verify their code at the station first.", confirmLabel: "Mark collected" }}>
                    Complete pickup
                  </ActionButton>
                )}
                <ActionButton
                  action={cancelReservationAction}
                  fields={{ id: r.id, material_id: r.material_id }}
                  className="btn btn--sm btn--danger"
                  reasonLabel={isRequester ? "Reason (optional)" : "Reason (shared with the student)"}
                  confirm={{ title: "Cancel this reservation?", body: "The quantity goes back on the shelf for someone else.", confirmLabel: "Cancel reservation", danger: true }}
                >
                  <X aria-hidden="true" /> Cancel reservation
                </ActionButton>
              </div>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
