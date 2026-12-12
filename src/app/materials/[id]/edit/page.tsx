import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ListingForm } from "@/components/ListingForm";
import { requireUser } from "@/lib/auth";
import { isAiEnabled } from "@/lib/config";
import { getRepo } from "@/lib/data";
import { isStaff } from "@/lib/roles";

export const metadata: Metadata = { title: "Edit listing" };

export default async function EditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/materials/${id}/edit`);
  const repo = getRepo();
  const m = await repo.getMaterial(user, id);
  if (!m) notFound();
  if (m.owner_id !== user.id && !isStaff(user.role)) redirect(`/materials/${id}`);
  const [locations, settings] = await Promise.all([repo.listLocations(), repo.getSettings()]);
  // Keep the current location selectable even if it has since been closed.
  const locs = m.pickup_location && !locations.some((l) => l.id === m.pickup_location_id) ? [...locations, m.pickup_location] : locations;
  return (
    <div className="container page">
      <header className="page-head">
        <div>
          <p className="eyebrow">Edit listing</p>
          <h1>{m.name}</h1>
          <p>Update quantity as things get used, or fix details. Changes are visible straight away.</p>
        </div>
      </header>
      <ListingForm
        id={m.id}
        existingImages={m.images}
        locations={locs}
        aiEnabled={isAiEnabled}
        requireApproval={settings.require_listing_approval}
        initial={{
          name: m.name, category: m.category, description: m.description, quantity: String(m.quantity), unit: m.unit,
          dimensions: m.dimensions ?? "", condition: m.condition, pickup_location_id: m.pickup_location_id,
          available_until: m.available_until ?? "", notes: m.notes ?? "", keywords: m.keywords.join(", "),
        }}
      />
    </div>
  );
}
