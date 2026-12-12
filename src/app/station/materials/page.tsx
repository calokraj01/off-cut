import type { Metadata } from "next";
import Link from "next/link";
import { Archive, Ban, Check, CirclePlay, Search } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { getRepo } from "@/lib/data";
import { ActionButton } from "@/components/ActionButton";
import { EmptyState } from "@/components/Feedback";
import { MaterialStatusBadge, SampleBadge } from "@/components/Status";
import { setMaterialStatusAction } from "@/app/actions/materials";
import { MATERIAL_STATUS_LABEL, categoryShort } from "@/lib/constants";
import { catalogueRef, formatDate, plural } from "@/lib/format";
import type { MaterialStatus } from "@/lib/types";
import { StationHead } from "../Head";

export const metadata: Metadata = { title: "Listings & review" };

const STATUSES: (MaterialStatus | "all")[] = ["all", "pending_review", "available", "reserved", "unavailable", "exchanged", "archived", "rejected"];

export default async function StationMaterials({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireStaff();
  const sp = await searchParams;
  const status = (STATUSES.find((s) => s === sp.status) ?? "all") as MaterialStatus | "all";
  const q = (sp.q ?? "").slice(0, 80);
  const items = await getRepo().adminListMaterials(user, { status, q: q || undefined });
  const qs = (s: string) => `/station/materials?status=${s}${q ? `&q=${encodeURIComponent(q)}` : ""}`;

  return (
    <>
      <StationHead title="Listings & review">Approve or reject new listings, and archive anything that shouldn’t be on the shelves.</StationHead>
      <form className="search-bar" role="search" action="/station/materials" method="get" style={{ marginBottom: 16 }}>
        <input type="hidden" name="status" value={status} />
        <div className="search-bar__input">
          <Search aria-hidden="true" />
          <label htmlFor="mat-q" className="sr-only">Search listings</label>
          <input id="mat-q" name="q" type="search" defaultValue={q} className="input" placeholder="Search listings" />
        </div>
        <button className="btn">Search</button>
      </form>
      <nav className="tabs" aria-label="Filter by status" style={{ flexWrap: "wrap", gap: 18 }}>
        {STATUSES.map((s) => (
          <Link key={s} href={qs(s)} aria-current={s === status ? "page" : undefined}>{s === "all" ? "All" : MATERIAL_STATUS_LABEL[s]}</Link>
        ))}
      </nav>
      {items.length === 0 ? (
        <EmptyState title="No listings here">{status === "pending_review" ? "Nothing is waiting for review." : "Try another filter."}</EmptyState>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th scope="col">Listing</th><th scope="col">Lister</th><th scope="col" className="num">Free qty</th><th scope="col">Status</th><th scope="col">Listed</th><th scope="col" className="actions">Actions</th></tr>
            </thead>
            <tbody>
              {items.map((m) => (
                <tr key={m.id}>
                  <td>
                    <Link href={`/materials/${m.id}`} className="link">{m.name}</Link>
                    <div className="small muted"><span className="mono">{catalogueRef(m.id)}</span> · {categoryShort(m.category)} {m.is_sample && <SampleBadge />}</div>
                  </td>
                  <td className="small">{m.owner?.display_name ?? "—"}</td>
                  <td className="num">{m.quantity} <span className="small muted">{plural(m.quantity, m.unit)}</span></td>
                  <td><MaterialStatusBadge status={m.status} quantity={m.quantity} /></td>
                  <td className="small">{formatDate(m.created_at)}</td>
                  <td className="actions">
                    <span className="row row--end" style={{ gap: 6 }}>
                      {m.status === "pending_review" && (
                        <ActionButton action={setMaterialStatusAction} fields={{ id: m.id, status: "available" }} className="btn btn--sm btn--mat"><Check aria-hidden="true" /> Approve</ActionButton>
                      )}
                      {!["rejected", "archived", "exchanged"].includes(m.status) && (
                        <ActionButton action={setMaterialStatusAction} fields={{ id: m.id, status: "rejected" }} className="btn btn--sm btn--danger"
                          confirm={{ title: `Reject “${m.name}”?`, body: "It will be hidden and the lister notified.", confirmLabel: "Reject", danger: true }}>
                          <Ban aria-hidden="true" /> Reject
                        </ActionButton>
                      )}
                      {!["archived", "rejected", "pending_review"].includes(m.status) && (
                        <ActionButton action={setMaterialStatusAction} fields={{ id: m.id, status: "archived" }} className="btn btn--sm btn--quiet"
                          confirm={{ title: `Archive “${m.name}”?`, body: "It will be hidden from students. Listings with active reservations can’t be archived.", confirmLabel: "Archive" }}>
                          <Archive aria-hidden="true" /> Archive
                        </ActionButton>
                      )}
                      {["archived", "rejected", "unavailable"].includes(m.status) && m.quantity > 0 && (
                        <ActionButton action={setMaterialStatusAction} fields={{ id: m.id, status: "available" }} className="btn btn--sm btn--quiet"><CirclePlay aria-hidden="true" /> Restore</ActionButton>
                      )}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
