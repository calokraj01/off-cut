import type { Metadata } from "next";
import Link from "next/link";
import { Archive, Inbox, Package, PackageCheck, Pencil, CircleX, Bell } from "lucide-react";
import { ActionButton } from "@/components/ActionButton";
import { Alert, EmptyState } from "@/components/Feedback";
import { ReservationList } from "@/components/ReservationList";
import { MaterialStatusBadge, SampleBadge } from "@/components/Status";
import { MaterialImage } from "@/components/Swatch";
import { setMaterialStatusAction } from "@/app/actions/materials";
import { requireUser } from "@/lib/auth";
import { ACTIVE_RESERVATION_STATUSES, categoryShort } from "@/lib/constants";
import { getRepo } from "@/lib/data";
import { formatDate, plural } from "@/lib/format";

export const metadata: Metadata = { title: "My activity" };

const TABS = [
  { id: "listings", label: "My Listings" },
  { id: "requests", label: "Requests" },
  { id: "reservations", label: "Active Reservations" },
  { id: "completed", label: "Completed Exchanges" },
  { id: "cancelled", label: "Cancelled & Expired" },
] as const;

export default async function ActivityPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser("/activity");
  const sp = await searchParams;
  const tab = TABS.some((t) => t.id === sp.tab) ? (sp.tab as (typeof TABS)[number]["id"]) : "listings";
  const repo = getRepo();
  await repo.expireOverdue();
  const [listings, mine, incoming] = await Promise.all([
    repo.listMaterialsByOwner(user),
    repo.listReservations(user, "mine"),
    repo.listReservations(user, "incoming"),
  ]);
  const activeMine = mine.filter((r) => ACTIVE_RESERVATION_STATUSES.includes(r.status));
  const completed = [...mine, ...incoming].filter((r) => r.status === "collected").sort((a, b) => (b.collected_at ?? "").localeCompare(a.collected_at ?? ""));
  const cancelled = mine.filter((r) => r.status === "cancelled" || r.status === "expired");
  const activeIncoming = incoming.filter((r) => ACTIVE_RESERVATION_STATUSES.includes(r.status));
  const counts = { listings: listings.length, requests: activeIncoming.length, reservations: activeMine.length, completed: completed.length, cancelled: cancelled.length };

  return (
    <div className="container page">
      <header className="page-head">
        <div>
          <p className="eyebrow">Everything you’ve put in and taken out</p>
          <h1>My activity</h1>
        </div>
        <div className="row">
          <Link href="/notifications" className="btn btn--quiet"><Bell aria-hidden="true" /> Notifications</Link>
          <Link href="/list" className="btn btn--accent">List Material</Link>
        </div>
      </header>
      {sp.deleted && <div style={{ marginBottom: 16 }}><Alert tone="success">Listing deleted.</Alert></div>}
      {sp.archived && <div style={{ marginBottom: 16 }}><Alert tone="success">Listing archived. It has exchange history, so it was kept for the record.</Alert></div>}

      <nav className="tabs" aria-label="Activity sections">
        {TABS.map((t) => (
          <Link key={t.id} href={`/activity?tab=${t.id}`} aria-current={tab === t.id ? "page" : undefined}>
            {t.label} <span className="count">{counts[t.id]}</span>
          </Link>
        ))}
      </nav>

      {tab === "listings" && (
        listings.length === 0 ? (
          <EmptyState icon={<Inbox aria-hidden="true" />} title="You haven’t listed anything yet" action={<Link href="/list" className="btn">List your first material</Link>}>
            Leftovers from your last project could be someone else’s starting point.
          </EmptyState>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>Material</th><th>Status</th><th className="num">Left</th><th>Reservations</th><th>Listed</th><th className="actions">Actions</th></tr>
              </thead>
              <tbody>
                {listings.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <Link href={`/materials/${m.id}`} className="row" style={{ gap: 12, textDecoration: "none", flexWrap: "nowrap" }}>
                        <span className="thumb" style={{ width: 56, height: 42, flex: "none", border: "1px solid var(--line)", borderRadius: 3, overflow: "hidden" }}>
                          <MaterialImage images={m.images} category={m.category} alt="" />
                        </span>
                        <span>
                          <strong style={{ display: "block" }}>{m.name}</strong>
                          <span className="small muted">{categoryShort(m.category)} {m.is_sample && <SampleBadge />}</span>
                        </span>
                      </Link>
                    </td>
                    <td><MaterialStatusBadge status={m.status} quantity={m.quantity} /></td>
                    <td className="num">{m.quantity} {plural(m.quantity, m.unit)}</td>
                    <td>{m.active_reservations ? `${m.active_reservations} active` : "—"}</td>
                    <td className="small">{formatDate(m.created_at)}</td>
                    <td className="actions">
                      <div className="row row--end" style={{ gap: 6, flexWrap: "nowrap" }}>
                        {!["archived", "rejected"].includes(m.status) && (
                          <Link href={`/materials/${m.id}/edit`} className="btn btn--sm btn--quiet" aria-label={`Edit ${m.name}`}><Pencil aria-hidden="true" /> Edit</Link>
                        )}
                        {m.status === "available" && (
                          <ActionButton action={setMaterialStatusAction} fields={{ id: m.id, status: "unavailable" }} className="btn btn--sm btn--quiet">Pause</ActionButton>
                        )}
                        {m.status === "unavailable" && m.quantity > 0 && (
                          <ActionButton action={setMaterialStatusAction} fields={{ id: m.id, status: "available" }} className="btn btn--sm btn--quiet">Resume</ActionButton>
                        )}
                        {!["archived"].includes(m.status) && !m.active_reservations && (
                          <ActionButton action={setMaterialStatusAction} fields={{ id: m.id, status: "archived" }} className="btn btn--sm btn--quiet"
                            confirm={{ title: "Archive this listing?", body: "It will be hidden from other students.", confirmLabel: "Archive" }}>
                            <Archive aria-hidden="true" />
                          </ActionButton>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {tab === "requests" && (
        activeIncoming.length ? (
          <div className="panel"><ReservationList items={activeIncoming} perspective="owner" /></div>
        ) : (
          <EmptyState icon={<Inbox aria-hidden="true" />} title="No open requests">When someone reserves one of your listings it appears here for you to confirm.</EmptyState>
        )
      )}

      {tab === "reservations" && (
        activeMine.length ? (
          <div className="panel"><ReservationList items={activeMine} perspective="requester" /></div>
        ) : (
          <EmptyState icon={<Package aria-hidden="true" />} title="No active reservations" action={<Link href="/explore" className="btn">Explore materials</Link>}>
            Reserve something and its pickup code will appear here.
          </EmptyState>
        )
      )}

      {tab === "completed" && (
        completed.length ? (
          <div className="panel">
            <p className="small muted" style={{ marginBottom: 8 }}>Materials you collected, and your materials collected by others.</p>
            <ReservationList items={completed} perspective="owner" />
          </div>
        ) : (
          <EmptyState icon={<PackageCheck aria-hidden="true" />} title="No completed exchanges yet">Collected pickups — yours and your listings’ — will be recorded here.</EmptyState>
        )
      )}

      {tab === "cancelled" && (
        cancelled.length ? (
          <div className="panel"><ReservationList items={cancelled} perspective="requester" /></div>
        ) : (
          <EmptyState icon={<CircleX aria-hidden="true" />} title="Nothing cancelled">Cancelled and expired reservations show up here.</EmptyState>
        )
      )}
    </div>
  );
}
