import type { Metadata } from "next";
import Link from "next/link";
import { Ban, Check, PackageCheck } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { getRepo } from "@/lib/data";
import { ActionButton } from "@/components/ActionButton";
import { EmptyState } from "@/components/Feedback";
import { ReservationStatusBadge, SampleBadge } from "@/components/Status";
import { cancelReservationAction, completePickupAction, confirmReservationAction, markReadyAction } from "@/app/actions/reservations";
import { RESERVATION_STATUS_LABEL } from "@/lib/constants";
import { catalogueRef, formatDateTime, plural, timeAgo } from "@/lib/format";
import type { ReservationStatus } from "@/lib/types";
import { StationHead } from "../Head";

export const metadata: Metadata = { title: "Reservations" };

const FILTERS: { id: ReservationStatus | "active" | "all"; label: string }[] = [
  { id: "active", label: "Active" },
  { id: "pending", label: RESERVATION_STATUS_LABEL.pending },
  { id: "confirmed", label: RESERVATION_STATUS_LABEL.confirmed },
  { id: "ready_for_pickup", label: RESERVATION_STATUS_LABEL.ready_for_pickup },
  { id: "collected", label: RESERVATION_STATUS_LABEL.collected },
  { id: "cancelled", label: RESERVATION_STATUS_LABEL.cancelled },
  { id: "expired", label: RESERVATION_STATUS_LABEL.expired },
  { id: "all", label: "All" },
];

export default async function StationReservations({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireStaff();
  const sp = await searchParams;
  const status = FILTERS.find((f) => f.id === sp.status)?.id ?? "active";
  const repo = getRepo();
  await repo.expireOverdue();
  const items = await repo.adminListReservations(user, status);

  return (
    <>
      <StationHead title="Reservations">Confirm requests, prepare pickups and close handovers. Codes are only checked on the Verify screen.</StationHead>
      <nav className="tabs" aria-label="Filter by status" style={{ flexWrap: "wrap", gap: 18 }}>
        {FILTERS.map((f) => (
          <Link key={f.id} href={`/station/reservations?status=${f.id}`} aria-current={f.id === status ? "page" : undefined}>{f.label}</Link>
        ))}
      </nav>
      {items.length === 0 ? (
        <EmptyState title="No reservations here">Try another status filter.</EmptyState>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Reference</th><th scope="col">Material</th><th scope="col" className="num">Qty</th>
                <th scope="col">Student</th><th scope="col">Status</th><th scope="col">Deadline</th><th scope="col" className="actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((r) => (
                <tr key={r.id}>
                  <td><Link href={`/reservations/${r.id}`} className="link mono small">{catalogueRef(r.id, "RES")}</Link><div className="small muted">{timeAgo(r.reserved_at)}</div></td>
                  <td>
                    <Link href={`/materials/${r.material_id}`} className="link">{r.material?.name ?? "Removed listing"}</Link>
                    <div className="small muted">shelf <span className="mono">{r.material?.storage_location ?? "—"}</span> {r.material?.is_sample && <SampleBadge />}</div>
                  </td>
                  <td className="num">{r.quantity} <span className="small muted">{plural(r.quantity, r.material?.unit ?? "")}</span></td>
                  <td className="small">{r.requester?.display_name}</td>
                  <td><ReservationStatusBadge status={r.status} /></td>
                  <td className="small">{formatDateTime(r.pickup_deadline)}</td>
                  <td className="actions">
                    <span className="row row--end" style={{ gap: 6 }}>
                      {r.status === "pending" && (
                        <ActionButton action={confirmReservationAction} fields={{ id: r.id, material_id: r.material_id }} className="btn btn--sm btn--mat"><Check aria-hidden="true" /> Confirm</ActionButton>
                      )}
                      {r.status === "confirmed" && (
                        <ActionButton action={markReadyAction} fields={{ id: r.id, material_id: r.material_id }} className="btn btn--sm">Mark ready</ActionButton>
                      )}
                      {(r.status === "confirmed" || r.status === "ready_for_pickup") && (
                        <ActionButton
                          action={completePickupAction}
                          fields={{ id: r.id, material_id: r.material_id }}
                          className="btn btn--sm btn--mat"
                          confirm={{ title: "Complete without scanning?", body: "Only do this if you have checked the student’s pickup code in person. Scanning on the Verify screen is preferred.", confirmLabel: "Mark collected" }}
                        >
                          <PackageCheck aria-hidden="true" /> Collected
                        </ActionButton>
                      )}
                      {["pending", "confirmed", "ready_for_pickup"].includes(r.status) && (
                        <ActionButton
                          action={cancelReservationAction}
                          fields={{ id: r.id, material_id: r.material_id }}
                          className="btn btn--sm btn--quiet"
                          reasonLabel="Reason (sent to the student)"
                          confirm={{ title: "Cancel this reservation?", body: "The quantity returns to the listing and both students are notified.", confirmLabel: "Cancel reservation", danger: true }}
                        >
                          <Ban aria-hidden="true" /> Cancel
                        </ActionButton>
                      )}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
