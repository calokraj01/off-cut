import Link from "next/link";
import { ArrowRight, ScanLine } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { getRepo } from "@/lib/data";
import { Alert, EmptyState } from "@/components/Feedback";
import { ReservationStatusBadge } from "@/components/Status";
import { catalogueRef, formatDateTime, plural, timeAgo, timeUntil } from "@/lib/format";
import { StationHead } from "./Head";
import { ActivityTable } from "./ActivityTable";

export default async function StationOverview({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireStaff();
  const sp = await searchParams;
  const repo = getRepo();
  await repo.expireOverdue();
  const [stats, active, review, activity] = await Promise.all([
    repo.adminStats(user),
    repo.adminListReservations(user, "active"),
    repo.adminListMaterials(user, { status: "pending_review" }),
    repo.recentActivity(user, 8),
  ]);
  const due = active.filter((r) => r.status !== "pending").sort((a, b) => (a.pickup_deadline ?? "").localeCompare(b.pickup_deadline ?? ""));

  const tiles = [
    { label: "Listings live", value: stats.availableListings, href: "/station/materials?status=available" },
    { label: "Awaiting review", value: stats.pendingReview, href: "/station/materials?status=pending_review" },
    { label: "Active reservations", value: stats.activeReservations, href: "/station/reservations" },
    { label: "Pickups due", value: stats.pendingPickups, href: "/station/reservations?status=ready_for_pickup" },
    { label: "Collected (all time)", value: stats.collectedReservations, href: "/station/reservations?status=collected" },
    { label: "Students", value: stats.students, href: "/station/users" },
  ];

  return (
    <>
      {sp.denied && <div style={{ marginBottom: 16 }}><Alert tone="warn">That area is for super admins only.</Alert></div>}
      <StationHead
        title="Station overview"
        actions={<Link href="/station/verify" className="btn btn--mat"><ScanLine aria-hidden="true" /> Verify a pickup</Link>}
      >
        What needs doing at the station today.
      </StationHead>

      <div className="tiles" style={{ marginBottom: 28 }}>
        {tiles.map((t) => (
          <Link key={t.label} href={t.href} className="tile" style={{ textDecoration: "none", color: "inherit" }}>
            <span className="tile__value">{t.value}</span>
            <span className="tile__label">{t.label}</span>
          </Link>
        ))}
      </div>

      <div className="grid-2" style={{ alignItems: "start", marginBottom: 28 }}>
        <section className="panel" aria-labelledby="due-h">
          <div className="panel__head"><h2 id="due-h">Pickups to prepare</h2><Link className="link-arrow small" href="/station/reservations">All <ArrowRight size={14} aria-hidden="true" /></Link></div>
          {due.length === 0 ? (
            <p className="muted small">Nothing confirmed and waiting for collection.</p>
          ) : (
            <ul className="stack" style={{ listStyle: "none", padding: 0, margin: 0, ["--gap" as string]: "10px" }}>
              {due.slice(0, 6).map((r) => (
                <li key={r.id} className="row row--between" style={{ gap: 8, borderBottom: "1px solid var(--line)", paddingBottom: 10 }}>
                  <div>
                    <Link href={`/reservations/${r.id}`} className="link"><strong>{r.material?.name}</strong></Link>
                    <div className="small muted">
                      {r.quantity} {plural(r.quantity, r.material?.unit ?? "")} · shelf <span className="mono">{r.material?.storage_location ?? "—"}</span> · {r.requester?.display_name}
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <ReservationStatusBadge status={r.status} />
                    <div className="small muted" title={formatDateTime(r.pickup_deadline)}>{r.pickup_deadline ? `due ${timeUntil(r.pickup_deadline)}` : ""}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel" aria-labelledby="rev-h">
          <div className="panel__head"><h2 id="rev-h">Listings awaiting review</h2><Link className="link-arrow small" href="/station/materials?status=pending_review">Review <ArrowRight size={14} aria-hidden="true" /></Link></div>
          {review.length === 0 ? (
            <p className="muted small">No listings waiting. New listings go live straight away unless approval is switched on in settings.</p>
          ) : (
            <ul className="stack" style={{ listStyle: "none", padding: 0, margin: 0, ["--gap" as string]: "10px" }}>
              {review.slice(0, 6).map((m) => (
                <li key={m.id} className="row row--between" style={{ gap: 8 }}>
                  <Link href={`/materials/${m.id}`} className="link">{m.name}</Link>
                  <span className="small muted mono">{catalogueRef(m.id)} · {timeAgo(m.created_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section aria-labelledby="act-h">
        <div className="panel__head"><h2 id="act-h">Recent activity</h2><Link className="link-arrow small" href="/station/activity">Full log <ArrowRight size={14} aria-hidden="true" /></Link></div>
        {activity.length ? <ActivityTable items={activity} /> : <EmptyState title="No activity yet" />}
      </section>
    </>
  );
}
