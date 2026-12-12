import { MATERIAL_STATUS_LABEL, RESERVATION_STATUS_LABEL } from "@/lib/constants";
import type { MaterialStatus, ReservationStatus } from "@/lib/types";

const MATERIAL_TONE: Record<MaterialStatus, string> = {
  available: "green",
  reserved: "amber",
  unavailable: "neutral",
  pending_review: "blue",
  exchanged: "ink",
  archived: "neutral",
  rejected: "red",
};

const RESERVATION_TONE: Record<ReservationStatus, string> = {
  pending: "amber",
  confirmed: "blue",
  ready_for_pickup: "green",
  collected: "ink",
  cancelled: "neutral",
  expired: "red",
};

export function MaterialStatusBadge({ status, quantity }: { status: MaterialStatus; quantity?: number }) {
  const label = status === "available" && quantity === 0 ? "None left" : MATERIAL_STATUS_LABEL[status];
  return <span className={`badge badge--${MATERIAL_TONE[status]}`}>{label}</span>;
}

export function ReservationStatusBadge({ status }: { status: ReservationStatus }) {
  return <span className={`badge badge--${RESERVATION_TONE[status]}`}>{RESERVATION_STATUS_LABEL[status]}</span>;
}

export function SampleBadge() {
  return (
    <span className="badge badge--sample" title="Demonstration listing — not a real student listing">
      Sample listing
    </span>
  );
}
