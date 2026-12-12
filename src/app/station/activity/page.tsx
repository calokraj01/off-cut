import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth";
import { getRepo } from "@/lib/data";
import { EmptyState } from "@/components/Feedback";
import { StationHead } from "../Head";
import { ActivityTable } from "../ActivityTable";

export const metadata: Metadata = { title: "Activity log" };

export default async function ActivityLogPage() {
  const user = await requireStaff();
  const items = await getRepo().recentActivity(user, 200);
  return (
    <>
      <StationHead title="Activity log">The latest 200 recorded actions: listings, reservations, pickups, moderation and settings changes.</StationHead>
      {items.length ? <ActivityTable items={items} /> : <EmptyState title="Nothing recorded yet" />}
    </>
  );
}
