import Link from "next/link";
import { Archive, CirclePause, CirclePlay, Trash2, Check, X, Ban } from "lucide-react";
import { ActionButton } from "@/components/ActionButton";
import { ReservationStatusBadge } from "@/components/Status";
import { deleteMaterialAction, setMaterialStatusAction } from "@/app/actions/materials";
import { cancelReservationAction, confirmReservationAction } from "@/app/actions/reservations";
import { formatDateTime, plural } from "@/lib/format";
import type { Material, Reservation } from "@/lib/types";
import { ACTIVE_RESERVATION_STATUSES, MATERIAL_STATUS_LABEL } from "@/lib/constants";

export function OwnerControls({ m }: { m: Material }) {
  const locked = ["pending_review", "rejected", "archived"].includes(m.status);
  return (
    <section className="panel" aria-labelledby="own-h">
      <p className="eyebrow">Your listing</p>
      <h2 id="own-h" className="h3" style={{ margin: "6px 0 6px" }}>Status: {MATERIAL_STATUS_LABEL[m.status]}</h2>
      <p className="small muted" style={{ marginBottom: 14 }}>
        {m.status === "pending_review" && "The station team will review this before it’s public."}
        {m.status === "rejected" && "The station team didn’t approve this listing."}
        {m.status === "archived" && "Archived listings are hidden from everyone else."}
        {m.status === "available" && "Visible to everyone and open for reservations."}
        {m.status === "unavailable" && "Visible, but paused — nobody can reserve it."}
        {m.status === "reserved" && "All of it is reserved right now."}
        {m.status === "exchanged" && "Everything was collected. Add quantity to list it again."}
      </p>
      <div className="row" style={{ gap: 8 }}>
        {!locked && m.status === "available" && (
          <ActionButton action={setMaterialStatusAction} fields={{ id: m.id, status: "unavailable" }} className="btn btn--sm btn--quiet">
            <CirclePause aria-hidden="true" /> Mark unavailable
          </ActionButton>
        )}
        {!locked && m.status === "unavailable" && m.quantity > 0 && (
          <ActionButton action={setMaterialStatusAction} fields={{ id: m.id, status: "available" }} className="btn btn--sm btn--quiet">
            <CirclePlay aria-hidden="true" /> Make available
          </ActionButton>
        )}
        {m.status !== "archived" && (
          <ActionButton
            action={setMaterialStatusAction}
            fields={{ id: m.id, status: "archived" }}
            className="btn btn--sm btn--quiet"
            confirm={{ title: "Archive this listing?", body: "It will be hidden from other students. You can still see it in My Activity.", confirmLabel: "Archive" }}
          >
            <Archive aria-hidden="true" /> Archive
          </ActionButton>
        )}
        <ActionButton
          action={deleteMaterialAction}
          fields={{ id: m.id }}
          className="btn btn--sm btn--danger"
          confirm={{ title: "Delete this listing?", body: "If it has exchange history it will be archived instead, so records stay accurate.", confirmLabel: "Delete", danger: true }}
        >
          <Trash2 aria-hidden="true" /> Delete
        </ActionButton>
      </div>
    </section>
  );
}

export function IncomingReservations({ reservations }: { reservations: Reservation[] }) {
  return (
    <section className="panel" aria-labelledby="inc-h">
      <h2 id="inc-h" className="h3" style={{ marginBottom: 10 }}>Reservation requests</h2>
      {reservations.length === 0 ? (
        <p className="small muted">No requests yet. You’ll get a notification when someone reserves this.</p>
      ) : (
        <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {reservations.map((r) => (
            <li key={r.id} style={{ padding: "10px 0", borderTop: "1px solid var(--line)" }}>
              <div className="row row--between">
                <strong>{r.requester?.display_name ?? "A student"}</strong>
                <ReservationStatusBadge status={r.status} />
              </div>
              <p className="small muted">{r.quantity} {plural(r.quantity, r.material?.unit ?? "")} · {formatDateTime(r.reserved_at)}</p>
              {r.note && <p className="small" style={{ marginTop: 4 }}>“{r.note}”</p>}
              {ACTIVE_RESERVATION_STATUSES.includes(r.status) && (
                <div className="row" style={{ gap: 6, marginTop: 8 }}>
                  {r.status === "pending" && (
                    <ActionButton action={confirmReservationAction} fields={{ id: r.id, material_id: r.material_id }} className="btn btn--sm btn--mat">
                      <Check aria-hidden="true" /> Confirm
                    </ActionButton>
                  )}
                  <ActionButton
                    action={cancelReservationAction}
                    fields={{ id: r.id, material_id: r.material_id }}
                    className="btn btn--sm btn--quiet"
                    reasonLabel="Reason (shared with the student)"
                    confirm={{ title: "Decline this reservation?", body: "The quantity goes back on the shelf and the student is notified.", confirmLabel: "Decline", danger: true }}
                  >
                    <X aria-hidden="true" /> Decline
                  </ActionButton>
                  <Link href={`/reservations/${r.id}`} className="btn btn--sm btn--quiet">Details</Link>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function StaffControls({ m }: { m: Material }) {
  return (
    <section className="panel" style={{ borderColor: "var(--mat)" }} aria-labelledby="staff-h">
      <p className="eyebrow" style={{ color: "var(--mat)" }}>Station staff</p>
      <h2 id="staff-h" className="h3" style={{ margin: "6px 0 12px" }}>Review & moderation</h2>
      <div className="row" style={{ gap: 8 }}>
        {m.status === "pending_review" && (
          <ActionButton action={setMaterialStatusAction} fields={{ id: m.id, status: "available" }} className="btn btn--sm btn--mat">
            <Check aria-hidden="true" /> Approve
          </ActionButton>
        )}
        {!["rejected", "archived"].includes(m.status) && (
          <ActionButton
            action={setMaterialStatusAction}
            fields={{ id: m.id, status: "rejected" }}
            className="btn btn--sm btn--danger"
            confirm={{ title: "Reject this listing?", body: "It will be hidden and the lister notified.", confirmLabel: "Reject", danger: true }}
          >
            <Ban aria-hidden="true" /> Reject
          </ActionButton>
        )}
        {m.status !== "archived" && (
          <ActionButton action={setMaterialStatusAction} fields={{ id: m.id, status: "archived" }} className="btn btn--sm btn--quiet"
            confirm={{ title: "Archive this listing?", body: "It will be hidden from students.", confirmLabel: "Archive" }}>
            <Archive aria-hidden="true" /> Archive
          </ActionButton>
        )}
        {["archived", "rejected", "unavailable"].includes(m.status) && m.quantity > 0 && (
          <ActionButton action={setMaterialStatusAction} fields={{ id: m.id, status: "available" }} className="btn btn--sm btn--quiet">
            <CirclePlay aria-hidden="true" /> Restore
          </ActionButton>
        )}
        <Link href={`/station/inventory?q=${encodeURIComponent(m.name)}`} className="btn btn--sm btn--quiet">Inventory</Link>
      </div>
    </section>
  );
}
