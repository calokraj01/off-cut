import Link from "next/link";
import type { ActivityLog } from "@/lib/types";
import { formatDateTime, timeAgo } from "@/lib/format";

function entityHref(a: ActivityLog): string | null {
  if (!a.entity_id) return null;
  if (a.entity_type === "material") return `/materials/${a.entity_id}`;
  if (a.entity_type === "reservation") return `/reservations/${a.entity_id}`;
  return null;
}

export function ActivityTable({ items }: { items: ActivityLog[] }) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr><th scope="col">When</th><th scope="col">Who</th><th scope="col">Action</th><th scope="col">Details</th></tr>
        </thead>
        <tbody>
          {items.map((a) => {
            const href = entityHref(a);
            return (
              <tr key={a.id}>
                <td className="small" title={formatDateTime(a.created_at)} style={{ whiteSpace: "nowrap" }}>{timeAgo(a.created_at)}</td>
                <td className="small">{a.actor_name ?? "System"}</td>
                <td><span className="mono small">{a.action}</span></td>
                <td className="small">
                  {a.details ?? ""}
                  {href && <> <Link href={href} className="link">Open</Link></>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
