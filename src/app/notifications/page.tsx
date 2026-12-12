import type { Metadata } from "next";
import { BellOff } from "lucide-react";
import { EmptyState } from "@/components/Feedback";
import { NotificationList } from "@/components/NotificationList";
import { markNotificationsReadAction } from "@/app/actions/reservations";
import { requireUser } from "@/lib/auth";
import { getRepo } from "@/lib/data";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const user = await requireUser("/notifications");
  const notes = await getRepo().listNotifications(user, 100);
  const unread = notes.filter((n) => !n.is_read).length;
  return (
    <div className="container page" style={{ maxWidth: 820 }}>
      <header className="page-head">
        <div>
          <p className="eyebrow">{unread} unread</p>
          <h1>Notifications</h1>
          <p>Reservation requests, confirmations, pickups and listing reviews.</p>
        </div>
        {unread > 0 && <form action={markNotificationsReadAction}><button className="btn btn--quiet">Mark all as read</button></form>}
      </header>
      {notes.length ? (
        <div className="panel"><NotificationList items={notes} /></div>
      ) : (
        <EmptyState icon={<BellOff aria-hidden="true" />} title="All quiet">You’ll be notified here when something happens with your listings or reservations.</EmptyState>
      )}
    </div>
  );
}
