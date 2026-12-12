import type { Metadata } from "next";
import Link from "next/link";
import { LayoutGrid, List, Search, SlidersHorizontal, X, PackageOpen } from "lucide-react";
import { MaterialCard, MaterialRow } from "@/components/MaterialCard";
import { EmptyState } from "@/components/Feedback";
import { CATEGORIES, CONDITIONS, categoryShort, conditionLabel } from "@/lib/constants";
import { getRepo } from "@/lib/data";
import type { MaterialFilters } from "@/lib/types";

export const metadata: Metadata = { title: "Explore materials" };

type SP = Record<string, string | undefined>;
const KEYS = ["q", "category", "condition", "availability", "location", "sort", "view"] as const;

function href(sp: SP, patch: Partial<Record<(typeof KEYS)[number], string | undefined>>) {
  const p = new URLSearchParams();
  for (const k of KEYS) {
    const v = k in patch ? patch[k] : sp[k];
    if (v) p.set(k, v);
  }
  const s = p.toString();
  return s ? `/explore?${s}` : "/explore";
}

export default async function ExplorePage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const filters: MaterialFilters = {
    q: sp.q?.slice(0, 80),
    category: CATEGORIES.some((c) => c.id === sp.category) ? sp.category : undefined,
    condition: CONDITIONS.some((c) => c.id === sp.condition) ? sp.condition : undefined,
    availability: sp.availability === "all" ? "all" : "available",
    location: sp.location,
    sort: sp.sort === "availability" || sp.sort === "oldest" ? sp.sort : "newest",
  };
  const repo = getRepo();
  const [materials, locations] = await Promise.all([repo.listMaterials(filters), repo.listLocations()]);
  const view = sp.view === "list" ? "list" : "grid";
  const locName = locations.find((l) => l.id === filters.location)?.name;

  const active = [
    filters.q && { label: `“${filters.q}”`, href: href(sp, { q: undefined }) },
    filters.category && { label: categoryShort(filters.category), href: href(sp, { category: undefined }) },
    filters.condition && { label: conditionLabel(filters.condition), href: href(sp, { condition: undefined }) },
    filters.location && locName && { label: locName, href: href(sp, { location: undefined }) },
    filters.availability === "all" && { label: "Including reserved", href: href(sp, { availability: undefined }) },
  ].filter(Boolean) as { label: string; href: string }[];

  const FilterPanel = (
    <div className="filters">
      <fieldset>
        <legend>Category</legend>
        <Link className="filter-chip" href={href(sp, { category: undefined })} aria-current={!filters.category}>All materials</Link>
        {CATEGORIES.map((c) => (
          <Link key={c.id} className="filter-chip" href={href(sp, { category: c.id })} aria-current={filters.category === c.id}>
            {c.label}
          </Link>
        ))}
      </fieldset>
      <fieldset>
        <legend>Condition</legend>
        <Link className="filter-chip" href={href(sp, { condition: undefined })} aria-current={!filters.condition}>Any condition</Link>
        {CONDITIONS.map((c) => (
          <Link key={c.id} className="filter-chip" href={href(sp, { condition: c.id })} aria-current={filters.condition === c.id}>
            {c.label}
          </Link>
        ))}
      </fieldset>
      <fieldset>
        <legend>Availability</legend>
        <Link className="filter-chip" href={href(sp, { availability: undefined })} aria-current={filters.availability !== "all"}>Available now</Link>
        <Link className="filter-chip" href={href(sp, { availability: "all" })} aria-current={filters.availability === "all"}>Include reserved & paused</Link>
      </fieldset>
      <fieldset>
        <legend>Pickup location</legend>
        <Link className="filter-chip" href={href(sp, { location: undefined })} aria-current={!filters.location}>Anywhere</Link>
        {locations.map((l) => (
          <Link key={l.id} className="filter-chip" href={href(sp, { location: l.id })} aria-current={filters.location === l.id}>
            {l.name}
          </Link>
        ))}
      </fieldset>
    </div>
  );

  return (
    <div className="container page">
      <header className="page-head">
        <div>
          <p className="eyebrow">01 — Discover · 02 — Compare</p>
          <h1>Explore materials</h1>
          <p>Leftovers from studios across campus. Reserve what you need and collect it from the station.</p>
        </div>
      </header>

      <div className="explore">
        <aside className="desktop-only" style={{ display: "block" }} aria-label="Filters">{FilterPanel}</aside>

        <div>
          <form action="/explore" method="get" className="search-bar" role="search">
            {KEYS.filter((k) => k !== "q" && sp[k]).map((k) => (
              <input key={k} type="hidden" name={k} value={sp[k]} />
            ))}
            <div className="search-bar__input">
              <Search aria-hidden="true" />
              <label htmlFor="q" className="sr-only">Search materials</label>
              <input id="q" name="q" type="search" className="input" placeholder="Try “5 mm foam board” or “balsa”" defaultValue={filters.q} />
            </div>
            <button className="btn btn--lg" type="submit">Search</button>
          </form>

          <details className="filters-mobile mobile-only" style={{ marginTop: 12 }}>
            <summary className="btn btn--quiet btn--block">
              <SlidersHorizontal aria-hidden="true" /> Filters {active.length > 0 && `(${active.length})`}
            </summary>
            <div className="panel" style={{ marginTop: 8 }}>{FilterPanel}</div>
          </details>

          <div className="toolbar">
            <div className="row" style={{ gap: 12 }}>
              <span className="small muted" aria-live="polite">
                <strong style={{ color: "var(--ink)" }}>{materials.length}</strong> {materials.length === 1 ? "material" : "materials"}
              </span>
              {active.length > 0 && (
                <div className="active-filters">
                  {active.map((a) => (
                    <Link key={a.label} href={a.href} aria-label={`Remove filter ${a.label}`}>
                      {a.label} <X aria-hidden="true" />
                    </Link>
                  ))}
                  <Link href="/explore" className="small" style={{ border: 0, background: "none" }}>Clear all</Link>
                </div>
              )}
            </div>
            <div className="row" style={{ gap: 8 }}>
              <div className="segmented" aria-label="Sort">
                <Link href={href(sp, { sort: undefined })} aria-current={filters.sort === "newest"}>Newest</Link>
                <Link href={href(sp, { sort: "availability" })} aria-current={filters.sort === "availability"}>Most available</Link>
              </div>
              <div className="segmented" aria-label="View">
                <Link href={href(sp, { view: undefined })} aria-current={view === "grid"} aria-label="Grid view"><LayoutGrid size={15} aria-hidden="true" /></Link>
                <Link href={href(sp, { view: "list" })} aria-current={view === "list"} aria-label="List view"><List size={15} aria-hidden="true" /></Link>
              </div>
            </div>
          </div>

          {materials.length === 0 ? (
            <EmptyState
              icon={<PackageOpen aria-hidden="true" />}
              title="Nothing on the shelf matches that"
              action={
                <div className="row" style={{ justifyContent: "center" }}>
                  <Link href="/explore" className="btn btn--quiet">Clear filters</Link>
                  {filters.availability !== "all" && <Link href={href(sp, { availability: "all" })} className="btn btn--quiet">Include reserved</Link>}
                  <Link href="/list" className="btn">List something instead</Link>
                </div>
              }
            >
              Try a broader word (“foam” instead of “5 mm white foam board”), another category, or check back later — new
              leftovers arrive after every crit.
            </EmptyState>
          ) : view === "list" ? (
            <div className="material-list">{materials.map((m) => <MaterialRow key={m.id} m={m} />)}</div>
          ) : (
            <div className="material-grid">{materials.map((m) => <MaterialCard key={m.id} m={m} />)}</div>
          )}
        </div>
      </div>
    </div>
  );
}
