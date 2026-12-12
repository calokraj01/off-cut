import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth";
import { getRepo } from "@/lib/data";
import { isSuperAdmin } from "@/lib/roles";
import { StationHead } from "../Head";
import { LocationForm } from "./LocationForm";

export const metadata: Metadata = { title: "Station locations" };

export default async function LocationsPage() {
  const user = await requireStaff();
  const locations = await getRepo().listLocations({ includeInactive: true });
  const sup = isSuperAdmin(user.role);
  return (
    <>
      <StationHead title="Station locations">
        Where students collect materials. Inactive locations stay on existing listings but can’t be chosen for new ones.
        {!sup && " Only super admins can add or remove locations."}
      </StationHead>
      <div className="stack" style={{ ["--gap" as string]: "16px" }}>
        {locations.map((l) => <LocationForm key={l.id} location={l} canDelete={sup} />)}
        {sup && <LocationForm />}
      </div>
    </>
  );
}
