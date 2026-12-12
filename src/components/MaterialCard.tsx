import Link from "next/link";
import { MapPin } from "lucide-react";
import { categoryShort, conditionLabel } from "@/lib/constants";
import { formatDate, plural } from "@/lib/format";
import type { Material } from "@/lib/types";
import { MaterialImage } from "./Swatch";
import { MaterialStatusBadge, SampleBadge } from "./Status";

export function MaterialCard({ m }: { m: Material }) {
  return (
    <Link href={`/materials/${m.id}`} className="mcard">
      <div className="mcard__media">
        <MaterialImage images={m.images} category={m.category} alt={m.name} />
        <div className="mcard__flags">
          <MaterialStatusBadge status={m.status} quantity={m.quantity} />
          {m.is_sample && <SampleBadge />}
        </div>
      </div>
      <div className="mcard__body">
        <span className="mcard__cat">{categoryShort(m.category)}</span>
        <h3 className="mcard__title">{m.name}</h3>
        <dl className="mcard__specs">
          <dt>Size</dt>
          <dd>{m.dimensions || "Not specified"}</dd>
          <dt>Cond.</dt>
          <dd>{conditionLabel(m.condition)}</dd>
        </dl>
        <div className="mcard__foot">
          <span>
            <span className="mcard__qty">{m.quantity}</span> {plural(m.quantity, m.unit)} left
          </span>
          <span className="row" style={{ gap: 4 }} title={m.pickup_location?.name}>
            <MapPin size={13} aria-hidden="true" />
            <span style={{ maxWidth: 130, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {m.pickup_location?.name.replace("OFF-CUT Station — ", "Station · ") ?? "—"}
            </span>
          </span>
        </div>
        <span className="small muted">Listed {formatDate(m.created_at)}</span>
      </div>
    </Link>
  );
}

export function MaterialRow({ m }: { m: Material }) {
  return (
    <Link href={`/materials/${m.id}`} className="mrow">
      <div className="mrow__thumb">
        <MaterialImage images={m.images} category={m.category} alt={m.name} />
      </div>
      <div style={{ minWidth: 0 }}>
        <div className="row" style={{ gap: 8 }}>
          <strong>{m.name}</strong>
          {m.is_sample && <SampleBadge />}
        </div>
        <div className="mrow__meta">
          <span>{categoryShort(m.category)}</span>
          <span>{m.dimensions || "Size not specified"}</span>
          <span>{conditionLabel(m.condition)}</span>
          <span>{m.pickup_location?.name}</span>
          <span>Listed {formatDate(m.created_at)}</span>
        </div>
      </div>
      <div style={{ textAlign: "right", display: "grid", gap: 6, justifyItems: "end" }}>
        <MaterialStatusBadge status={m.status} quantity={m.quantity} />
        <span className="small">
          <strong>{m.quantity}</strong> {plural(m.quantity, m.unit)}
        </span>
      </div>
    </Link>
  );
}
