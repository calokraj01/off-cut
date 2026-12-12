import type { Metadata } from "next";
import { ListingForm } from "@/components/ListingForm";
import { requireUser } from "@/lib/auth";
import { isAiEnabled } from "@/lib/config";
import { getRepo } from "@/lib/data";

export const metadata: Metadata = { title: "List a material" };

export default async function ListPage() {
  await requireUser("/list");
  const repo = getRepo();
  const [locations, settings] = await Promise.all([repo.listLocations(), repo.getSettings()]);
  return (
    <div className="container page">
      <header className="page-head">
        <div>
          <p className="eyebrow">06 — Pass it on</p>
          <h1>List a material</h1>
          <p>Leftovers from your last project? Tell people what it is, how much there is and where to collect it.</p>
        </div>
      </header>
      <ListingForm locations={locations} aiEnabled={isAiEnabled} requireApproval={settings.require_listing_approval} />
    </div>
  );
}
