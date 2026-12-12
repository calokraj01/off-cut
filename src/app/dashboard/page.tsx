import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Bell, Inbox, Package, Plus, Search, Warehouse } from "lucide-react";
import { MaterialCard } from "@/components/MaterialCard";
import { EmptyState, Alert } from "@/components/Feedback";
import { NotificationList } from "@/components/NotificationList";
import { ReservationList } from "@/components/ReservationList";
import { MaterialStatusBadge } from "@/components/Status";
import { Swatch } from "@/components/Swatch";
import { markNotificationsReadAction } from "@/app/actions/reservations";
import { requireUser } from "@/lib/auth";
import { ACTIVE_RESERVATION_STATUSES, CATEGORIES } from "@/lib/constants";
import { getRepo } from "@/lib/data";
import { plural } from "@/lib/format";
import { isStaff } from "@/lib/roles";

export const metadata: Metadata = { title: "Dashboard" };

export default async function Dashboard({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser("/dashboard");
  if (!user.department || !user.year_of_study) redirect("/profile?setup=1");
  const sp = await searchParams;
  const repo = getRepo();
  await repo.expireOverdue();
  const [mine, incoming, listings, recent, notes, settings] = await Promise.all([
    repo.listReservations(user, "mine"),
    repo.listReservations(user, "incoming"),
    repo.listMaterialsByOwner(user),
    repo.listMaterials({ sort: "newest" }),
    repo.listNotifications(user, 6),
    repo.getSettings(),
  ]);
  const active = mine.filter((r) => ACTIVE_RESERVATION_STATUSES.includes(r.status));
  const toAction = incoming.filter((r) => r.status === "pending");
  const fresh = recent.filter((m) => m.owner_id !== user.id).slice(0, 4);
  const firstName = user.full_name.split(" ")[0];
  const stats = [
    { label: "Materials listed", value: listings.length },
    { label: "Reservations made", value: mine.length },
    { label: "Collected by you", value: mine.filter((r) => r.status === "collected").length },
    { label: "Passed on to others", value: incoming.filter((r) => r.status === "collected").length },
  ];

  return (
    <div className="container page">
      {sp.denied && <div style={{ marginBottom: 20 }}><Alert tone="warn">That area is for station staff only.</Alert></div>}
      {sp.welcome && <div style={{ marginBottom: 20 }}><Alert tone="success">Welcome to OFF-CUT! Start by exploring what’s on the shelves, or list your own leftovers.</Alert></div>}

      <header className="page-head">
        <div>
          <p className="eyebrow">{user.department} · {user.year_of_study}</p>
          <h1>Hi {firstName}.</h1>
          <p>What are you making this week?</p>
        </div>
        <div className="row">
          {isStaff(user.role) && <Link href="/station" className="btn btn--mat"><Warehouse aria-hidden="true" /> Station dashboard</Link>}
          <Link href="/list" className="btn btn--accent"><Plus aria-hidden="true" /> List Material</Link>
        </div>
      </header>

      <form action="/explore" method="get" className="search-bar" role="search" style={{ marginBottom: 20 }}>
        <div className="search-bar__input">
          <Search aria-hidden="true" />
          <label htmlFor="dq" className="sr-only">Search materials</label>
          <input id="dq" name="q" type="search" className="input" placeholder="Search materials — e.g. foam board, acrylic, felt" />
        </div>
        <button className="btn btn--lg" type="submit">Find</button>
      </form>
      <div className="row" style={{ gap: 6, marginBottom: 32 }}>
        {CATEGORIES.map((c) => (
          <Link key={c.id} href={`/explore?category=${c.id}`} className="badge badge--neutral badge--plain" style={{ textTransform: "none", fontSize: ".8rem", padding: "5px 10px", textDecoration: "none", display: "inline-flex", gap: 6 }}>
            <span style={{ width: 14, height: 14, display: "inline-block", borderRadius: 2, overflow: "hidden" }}><Swatch category={c.id} label={false} /></span>
            {c.short}
          </Link>
        ))}
      </div>

      {settings.station_notice && <div style={{ marginBottom: 24 }}><Alert tone="info">{settings.station_notice}</Alert></div>}

      <div className="split">
        <div className="stack" style={{ ["--gap" as string]: "24px" }}>
          {toAction.length > 0 && (
            <section className="panel" style={{ borderColor: "var(--cut)" }} aria-labelledby="req-h">
              <div className="panel__head">
                <h2 id="req-h">Requests for your materials <span className="badge badge--cut badge--plain">{toAction.length}</span></h2>
                <Link href="/activity?tab=requests" className="small link">All requests</Link>
              </div>
              <ReservationList items={toAction.slice(0, 4)} perspective="owner" />
            </section>
          )}

          <section className="panel" aria-labelledby="ar-h">
            <div className="panel__head">
              <h2 id="ar-h">My active reservations</h2>
              <Link href="/activity?tab=reservations" className="small link">View all</Link>
            </div>
            {active.length ? (
              <ReservationList items={active} perspective="requester" />
            ) : (
              <EmptyState icon={<Package aria-hidden="true" />} title="Nothing reserved" action={<Link href="/explore" className="btn btn--sm">Explore materials</Link>}>
                Reserved materials and their pickup codes will appear here.
              </EmptyState>
            )}
          </section>

          <section aria-labelledby="rec-h">
            <div className="row row--between" style={{ marginBottom: 14 }}>
              <h2 id="rec-h" className="h3">Recently added</h2>
              <Link href="/explore" className="link-arrow small">Explore all <ArrowRight aria-hidden="true" /></Link>
            </div>
            {fresh.length ? (
              <div className="material-grid">{fresh.map((m) => <MaterialCard key={m.id} m={m} />)}</div>
            ) : (
              <EmptyState title="No new materials yet">Check back after the next crit.</EmptyState>
            )}
          </section>
        </div>

        <aside className="stack" style={{ ["--gap" as string]: "24px" }}>
          <section className="panel" aria-labelledby="ex-h">
            <h2 id="ex-h" className="h3" style={{ marginBottom: 12 }}>Your exchange activity</h2>
            <div className="tiles" style={{ gridTemplateColumns: "1fr 1fr" }}>
              {stats.map((s) => (
                <div key={s.label} className="tile" style={{ padding: 12 }}>
                  <span className="tile__value" style={{ fontSize: "1.6rem" }}>{s.value}</span>
                  <span className="tile__label">{s.label}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="panel" aria-labelledby="no-h">
            <div className="panel__head">
              <h2 id="no-h" className="row" style={{ gap: 8 }}><Bell size={18} aria-hidden="true" /> Updates</h2>
              {notes.some((n) => !n.is_read) && (
                <form action={markNotificationsReadAction}><button className="btn btn--sm btn--quiet">Mark all read</button></form>
              )}
            </div>
            {notes.length ? <NotificationList items={notes} /> : <p className="small muted">No updates yet.</p>}
            <Link href="/notifications" className="small link" style={{ display: "inline-block", marginTop: 10 }}>All notifications</Link>
          </section>

          <section className="panel" aria-labelledby="ml-h">
            <div className="panel__head">
              <h2 id="ml-h">My listings</h2>
              <Link href="/activity?tab=listings" className="small link">Manage</Link>
            </div>
            {listings.length ? (
              <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
                {listings.slice(0, 5).map((m) => (
                  <li key={m.id} style={{ borderTop: "1px solid var(--line)" }}>
                    <Link href={`/materials/${m.id}`} className="row row--between" style={{ padding: "10px 0", textDecoration: "none", flexWrap: "nowrap" }}>
                      <span style={{ minWidth: 0 }}>
                        <strong style={{ display: "block", fontSize: ".95rem" }}>{m.name}</strong>
                        <span className="small muted">{m.quantity} {plural(m.quantity, m.unit)} left</span>
                      </span>
                      <MaterialStatusBadge status={m.status} quantity={m.quantity} />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={<Inbox aria-hidden="true" />} title="No listings yet" action={<Link href="/list" className="btn btn--sm">List leftovers</Link>}>
                Got offcuts from your last project? Pass them on.
              </EmptyState>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
