import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth";
import { isSuperAdmin, ROLE_LABEL } from "@/lib/roles";
import { StationNav } from "./StationNav";

export const metadata: Metadata = { title: { default: "OFF-CUT Station", template: "%s · Station · OFF-CUT" } };

/** Every page under /station is server-checked here; pages and actions re-check too. */
export default async function StationLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStaff();
  return (
    <div className="container page">
      <div className="row row--between" style={{ marginBottom: 20 }}>
        <p className="eyebrow">OFF-CUT Station · {ROLE_LABEL[user.role]}</p>
      </div>
      <div className="admin">
        <StationNav superAdmin={isSuperAdmin(user.role)} />
        <div style={{ minWidth: 0 }}>{children}</div>
      </div>
    </div>
  );
}
