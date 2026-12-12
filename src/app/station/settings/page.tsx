import type { Metadata } from "next";
import { requireSuperAdmin } from "@/lib/auth";
import { getRepo } from "@/lib/data";
import { isDemoMode } from "@/lib/config";
import { resetDemoAction } from "@/app/actions/admin";
import { formatDateTime } from "@/lib/format";
import { StationHead } from "../Head";
import { SettingsForm } from "./SettingsForm";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  await requireSuperAdmin();
  const settings = await getRepo().getSettings();
  return (
    <>
      <StationHead title="Platform settings">Last changed {formatDateTime(settings.updated_at)}. These are stored in the database and enforced there too.</StationHead>
      <SettingsForm settings={settings} />
      {isDemoMode && (
        <section className="panel" style={{ marginTop: 24, borderColor: "var(--cut)" }} aria-labelledby="reset-h">
          <div className="panel__head"><h2 id="reset-h">Reset demo data</h2></div>
          <p className="small muted" style={{ marginBottom: 12 }}>
            Demo mode only. Restores the sample listings, accounts and reservations and signs everyone out. Nothing here touches a real database.
          </p>
          <form action={resetDemoAction}>
            <button className="btn btn--danger btn--sm">Reset demo data</button>
          </form>
        </section>
      )}
    </>
  );
}
