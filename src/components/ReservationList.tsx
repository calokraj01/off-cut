import Link from "next/link";
import { ReservationStatusBadge } from "./Status";
import { MaterialImage } from "./Swatch";
import { formatDateTime, plural, timeUntil } from "@/lib/format";
import type { Reservation } from "@/lib/types";

/** Compact reservation rows used on the dashboard, activity and station pages. */
export function ReservationList({ items, perspective }: { items: Reservation[]; perspective: "requester" | "owner" | "staff" }) {
  return (
    <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
      {items.map((r) => (
        <li key={r.id}>
          <Link href={`/reservations/${r.id}`} className="mrow">
            <div className="mrow__thumb">
              <MaterialImage images={r.material?.images ?? []} category={r.material?.category ?? "other"} alt="" />
            </div>
            <div style={{ minWidth: 0 }}>
              <strong style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.material?.name ?? "Material"}</strong>
              <div className="mrow__meta">
                <span>{r.quantity} {plural(r.quantity, r.material?.unit ?? "")}</span>
                {perspective !== "requester" && <span>for {r.requester?.display_name}</span>}
                {perspective === "staff" && <span>from {r.owner?.display_name}</span>}
                <span>{r.material?.pickup_location?.name}</span>
                {["confirmed", "ready_for_pickup", "pending"].includes(r.status) && r.pickup_deadline ? (
                  <span>{timeUntil(r.pickup_deadline)}</span>
                ) : (
                  <span>{formatDateTime(r.collected_at ?? r.cancelled_at ?? r.reserved_at)}</span>
                )}
              </div>
            </div>
            <ReservationStatusBadge status={r.status} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
