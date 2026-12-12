import Link from "next/link";
import { timeAgo } from "@/lib/format";
import type { Notification } from "@/lib/types";

export function NotificationList({ items }: { items: Notification[] }) {
  return (
    <ul className="notes">
      {items.map((n) => (
        <li key={n.id} data-unread={!n.is_read}>
          <span className="notes__dot" aria-label={n.is_read ? undefined : "Unread"} />
          <div style={{ minWidth: 0 }}>
            {n.link ? (
              <Link href={n.link} className="notes__title" style={{ textDecoration: "none" }}>{n.title}</Link>
            ) : (
              <span className="notes__title">{n.title}</span>
            )}
            <p className="notes__msg">{n.message}</p>
          </div>
          <time dateTime={n.created_at}>{timeAgo(n.created_at)}</time>
        </li>
      ))}
    </ul>
  );
}
