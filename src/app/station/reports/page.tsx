import type { Metadata } from "next";
import { requireSuperAdmin } from "@/lib/auth";
import { getRepo } from "@/lib/data";
import { categoryLabel } from "@/lib/constants";
import { StationHead } from "../Head";

export const metadata: Metadata = { title: "Reports" };

function Columns({ data, label }: { data: { month: string; count: number }[]; label: string }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <figure style={{ margin: 0 }}>
      <div className="cols-chart" role="img" aria-label={`${label}: ${data.map((d) => `${d.month} ${d.count}`).join(", ")}`}>
        {data.map((d) => (
          <div key={d.month} className="cols-chart__col">
            <span>{d.count}</span>
            <div className="cols-chart__bar" style={{ height: `${(d.count / max) * 100}%` }} />
          </div>
        ))}
      </div>
      <div className="cols-chart__labels" aria-hidden="true">{data.map((d) => <span key={d.month}>{d.month}</span>)}</div>
    </figure>
  );
}

export default async function ReportsPage() {
  const me = await requireSuperAdmin();
  const r = await getRepo().adminReports(me);
  const maxCat = Math.max(1, ...r.byCategory.map((c) => c.listings));
  const t = r.totals;
  const rate = t.reservations ? Math.round((t.collected / t.reservations) * 100) : 0;
  return (
    <>
      <StationHead title="Reports">
        Counts come straight from the platform’s own records, sample listings included. They show activity on OFF-CUT, not measured environmental impact.
      </StationHead>
      <div className="tiles" style={{ marginBottom: 28 }}>
        {[
          { label: "Listings created", value: t.listings },
          { label: "Reservations made", value: t.reservations },
          { label: "Collected", value: t.collected },
          { label: "Cancelled", value: t.cancelled },
          { label: "Expired", value: t.expired },
          { label: "Collection rate", value: `${rate}%` },
        ].map((x) => (
          <div key={x.label} className="tile"><span className="tile__value">{x.value}</span><span className="tile__label">{x.label}</span></div>
        ))}
      </div>
      <div className="grid-2" style={{ alignItems: "start", marginBottom: 28 }}>
        <section className="panel"><div className="panel__head"><h2>New listings by month</h2></div><Columns data={r.listingsByMonth} label="New listings by month" /></section>
        <section className="panel"><div className="panel__head"><h2>Completed pickups by month</h2></div><Columns data={r.completedByMonth} label="Completed pickups by month" /></section>
      </div>
      <section className="panel" aria-labelledby="cat-h">
        <div className="panel__head"><h2 id="cat-h">By category</h2><span className="small muted">bar = listings</span></div>
        <div className="bar-chart" style={{ marginBottom: 20 }}>
          {r.byCategory.map((c) => (
            <div key={c.category} className="bar-chart__row">
              <span>{categoryLabel(c.category)}</span>
              <div className="bar-chart__track"><div className="bar-chart__fill" style={{ width: `${(c.listings / maxCat) * 100}%` }} /></div>
              <span className="bar-chart__value">{c.listings}</span>
            </div>
          ))}
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th scope="col">Category</th><th scope="col" className="num">Listings</th><th scope="col" className="num">Reservations</th><th scope="col" className="num">Collected</th><th scope="col" className="num">Units collected</th></tr></thead>
            <tbody>
              {r.byCategory.map((c) => (
                <tr key={c.category}><td>{categoryLabel(c.category)}</td><td className="num">{c.listings}</td><td className="num">{c.reservations}</td><td className="num">{c.collected}</td><td className="num">{c.quantityCollected}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
