import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock, MapPin, Pencil, ShieldCheck } from "lucide-react";
import { Alert } from "@/components/Feedback";
import { MaterialStatusBadge, ReservationStatusBadge, SampleBadge } from "@/components/Status";
import { ACTIVE_RESERVATION_STATUSES, categoryLabel, conditionLabel, CONDITIONS } from "@/lib/constants";
import { getCurrentUser } from "@/lib/auth";
import { getRepo } from "@/lib/data";
import { catalogueRef, formatDate, isDatePast, plural, timeAgo } from "@/lib/format";
import { isStaff } from "@/lib/roles";
import { Gallery } from "./Gallery";
import { ReserveForm } from "./ReserveForm";
import { OwnerControls, StaffControls, IncomingReservations } from "./Controls";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const user = await getCurrentUser();
  const m = await getRepo().getMaterial(user, id);
  return { title: m ? m.name : "Material not found" };
}

export default async function MaterialPage({ params, searchParams }: Props) {
  const [{ id }, sp, user] = await Promise.all([params, searchParams, getCurrentUser()]);
  const repo = getRepo();
  if (user) await repo.expireOverdue();
  const m = await repo.getMaterial(user, id);
  if (!m) notFound();

  const isOwner = user?.id === m.owner_id;
  const staff = isStaff(user?.role);
  const [mine, incoming] = await Promise.all([
    user && !isOwner ? repo.listReservations(user, "mine") : Promise.resolve([]),
    user && isOwner ? repo.listReservations(user, "incoming") : Promise.resolve([]),
  ]);
  const myActive = mine.find((r) => r.material_id === m.id && ACTIVE_RESERVATION_STATUSES.includes(r.status));
  const forThis = incoming.filter((r) => r.material_id === m.id);
  const expired = isDatePast(m.available_until);
  const canReserve = m.status === "available" && m.quantity > 0 && !expired && m.pickup_location?.is_active;

  return (
    <div className="container page">
      <Link href="/explore" className="link-arrow small" style={{ borderBottom: 0, marginBottom: 20 }}>
        <ArrowLeft aria-hidden="true" /> Back to materials
      </Link>

      {sp.listed && (
        <div style={{ marginBottom: 20 }}>
          <Alert tone="success">
            <strong>Listed.</strong>{" "}
            {m.status === "pending_review"
              ? "The station team will review it before it goes public."
              : "It’s now visible to other students. Drop it at the station when you can."}
          </Alert>
        </div>
      )}
      {sp.updated && <div style={{ marginBottom: 20 }}><Alert tone="success">Listing updated.</Alert></div>}
      {m.is_sample && (
        <div style={{ marginBottom: 20 }}>
          <Alert tone="info">This is a <strong>sample listing</strong> created to demonstrate OFF-CUT. It isn’t a real student’s material.</Alert>
        </div>
      )}

      <div className="split">
        <div className="stack" style={{ ["--gap" as string]: "28px" }}>
          <Gallery images={m.images} category={m.category} name={m.name} />

          <section>
            <p className="eyebrow">{categoryLabel(m.category)} · <span className="mono">{catalogueRef(m.id)}</span></p>
            <h1 style={{ fontSize: "var(--step-4)", letterSpacing: "-0.035em", margin: "10px 0 14px" }}>{m.name}</h1>
            <div className="row" style={{ gap: 8 }}>
              <MaterialStatusBadge status={m.status} quantity={m.quantity} />
              {m.is_sample && <SampleBadge />}
              <span className="small muted">Listed {timeAgo(m.created_at)}</span>
            </div>
          </section>

          <section aria-labelledby="desc-h">
            <h2 id="desc-h" className="h3" style={{ marginBottom: 8 }}>Description</h2>
            <p style={{ whiteSpace: "pre-line", color: "var(--ink-2)", maxWidth: "65ch" }}>{m.description}</p>
            {m.notes && (
              <p className="small" style={{ marginTop: 12, color: "var(--ink-2)" }}>
                <strong>Notes: </strong>{m.notes}
              </p>
            )}
          </section>

          <section aria-labelledby="spec-h">
            <h2 id="spec-h" className="h3" style={{ marginBottom: 8 }}>Specification</h2>
            <dl className="spec-table">
              <dt>Quantity</dt>
              <dd>{m.quantity} {plural(m.quantity, m.unit)} available{m.active_reservations ? ` · ${m.active_reservations} active reservation${m.active_reservations === 1 ? "" : "s"}` : ""}</dd>
              <dt>Size</dt>
              <dd>{m.dimensions || "Not specified by the lister"}</dd>
              <dt>Condition</dt>
              <dd>{conditionLabel(m.condition)} <span className="muted small">— {CONDITIONS.find((c) => c.id === m.condition)?.hint}</span></dd>
              <dt>Available until</dt>
              <dd>{m.available_until ? formatDate(m.available_until) : "No end date"}</dd>
              <dt>Listed by</dt>
              <dd>{isOwner ? "You" : m.owner?.display_name ?? "A student"}{m.owner?.department ? ` · ${m.owner.department}` : ""}</dd>
              {m.keywords.length > 0 && (
                <>
                  <dt>Keywords</dt>
                  <dd className="row" style={{ gap: 6 }}>
                    {m.keywords.map((k) => <Link key={k} href={`/explore?q=${encodeURIComponent(k)}`} className="badge badge--neutral badge--plain" style={{ textTransform: "none", textDecoration: "none" }}>{k}</Link>)}
                  </dd>
                </>
              )}
              {(isOwner || staff) && m.storage_location && (
                <>
                  <dt>Station shelf</dt>
                  <dd className="mono">{m.storage_location}</dd>
                </>
              )}
            </dl>
          </section>

          {m.pickup_location && (
            <section className="panel" aria-labelledby="loc-h">
              <div className="row" style={{ gap: 10, alignItems: "flex-start" }}>
                <MapPin aria-hidden="true" />
                <div>
                  <h2 id="loc-h" className="h3">{m.pickup_location.name}</h2>
                  <p className="muted small" style={{ marginTop: 4 }}>{m.pickup_location.location_details}</p>
                  <p className="small" style={{ marginTop: 8 }}>{m.pickup_location.description}</p>
                  {m.pickup_location.opening_hours && (
                    <p className="small row" style={{ gap: 6, marginTop: 8 }}><Clock size={14} aria-hidden="true" /> {m.pickup_location.opening_hours}</p>
                  )}
                  {!m.pickup_location.is_active && <p className="small" style={{ color: "var(--red)", marginTop: 8 }}>This pickup point is currently closed.</p>}
                </div>
              </div>
            </section>
          )}
        </div>

        <aside className="reserve-box stack" style={{ ["--gap" as string]: "16px" }}>
          {isOwner ? (
            <>
              <OwnerControls m={m} />
              <IncomingReservations reservations={forThis} />
            </>
          ) : (
            <section className="panel" aria-labelledby="reserve-h">
              <p className="eyebrow">03 — Reserve</p>
              <h2 id="reserve-h" className="h3" style={{ margin: "6px 0 14px" }}>
                {myActive ? "You’ve reserved this" : canReserve ? "Reserve this material" : "Not available to reserve"}
              </h2>
              {myActive ? (
                <div className="stack">
                  <div className="row row--between">
                    <span>{myActive.quantity} {plural(myActive.quantity, m.unit)}</span>
                    <ReservationStatusBadge status={myActive.status} />
                  </div>
                  <Link href={`/reservations/${myActive.id}`} className="btn btn--block">View reservation & pickup code</Link>
                </div>
              ) : !canReserve ? (
                <p className="muted">
                  {m.status === "reserved" ? "Everything has been reserved. Check back — reservations that aren’t collected go back on the shelf." :
                   expired ? "This listing’s availability window has ended." :
                   !m.pickup_location?.is_active ? "Its pickup point is closed at the moment." :
                   m.status === "pending_review" ? "This listing is waiting for station review." :
                   "The lister has paused this listing."}
                </p>
              ) : !user ? (
                <div className="stack">
                  <p className="muted small">Sign in with your university account to reserve. It’s free.</p>
                  <Link href={`/sign-in?next=/materials/${m.id}`} className="btn btn--block btn--lg">Sign in to reserve</Link>
                  <Link href={`/join?next=/materials/${m.id}`} className="btn btn--ghost btn--block">Join OFF-CUT</Link>
                </div>
              ) : user.is_suspended ? (
                <p className="muted">Your account is suspended, so you can’t reserve materials.</p>
              ) : (
                <ReserveForm materialId={m.id} max={m.quantity} unit={m.unit} locationName={m.pickup_location?.name ?? "the station"} />
              )}
            </section>
          )}

          {staff && <StaffControls m={m} />}

          <p className="small muted row" style={{ gap: 6 }}>
            <ShieldCheck size={14} aria-hidden="true" /> No payments. Pickup codes contain no personal information.
          </p>
          {isOwner && (
            <Link href={`/materials/${m.id}/edit`} className="btn btn--quiet btn--block"><Pencil aria-hidden="true" /> Edit listing</Link>
          )}
        </aside>
      </div>
    </div>
  );
}
