import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { getRepo } from "@/lib/data";
import { EmptyState } from "@/components/Feedback";
import { MaterialStatusBadge, SampleBadge } from "@/components/Status";
import { categoryShort } from "@/lib/constants";
import { catalogueRef } from "@/lib/format";
import { StationHead } from "../Head";
import { InventoryRow } from "./InventoryRow";

export const metadata: Metadata = { title: "Inventory" };

export default async function InventoryPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireStaff();
  const sp = await searchParams;
  const q = (sp.q ?? "").slice(0, 80);
  const items = (await getRepo().adminListMaterials(user, { q: q || undefined, status: "all" })).filter((m) =>
    ["available", "reserved", "unavailable", "pending_review"].includes(m.status),
  );
  return (
    <>
      <StationHead title="Inventory">Correct quantities after a shelf count and record where each item sits. Quantity is what is still free to reserve.</StationHead>
      <form className="search-bar" role="search" action="/station/inventory" method="get" style={{ marginBottom: 20 }}>
        <div className="search-bar__input">
          <Search aria-hidden="true" />
          <label htmlFor="inv-q" className="sr-only">Search inventory</label>
          <input id="inv-q" name="q" type="search" defaultValue={q} className="input" placeholder="Search by name or keyword" />
        </div>
        <button className="btn">Search</button>
      </form>
      {q && <p className="small muted" style={{ marginBottom: 12 }}>Results for “{q}” · <Link href="/station/inventory" className="link">clear</Link></p>}
      {items.length === 0 ? (
        <EmptyState title="Nothing matches">Archived, exchanged and rejected listings are not shown here.</EmptyState>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th scope="col">Material</th><th scope="col">Status</th><th scope="col">Quantity & shelf</th></tr>
            </thead>
            <tbody>
              {items.map((m) => (
                <tr key={m.id}>
                  <td>
                    <Link href={`/materials/${m.id}`} className="link">{m.name}</Link>
                    <div className="small muted"><span className="mono">{catalogueRef(m.id)}</span> · {categoryShort(m.category)} · {m.pickup_location?.name} {m.is_sample && <SampleBadge />}</div>
                  </td>
                  <td><MaterialStatusBadge status={m.status} quantity={m.quantity} /></td>
                  <td><InventoryRow id={m.id} quantity={m.quantity} unit={m.unit} storage={m.storage_location} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
