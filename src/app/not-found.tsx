import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container page" style={{ minHeight: "50vh" }}>
      <p className="eyebrow">404 — offcut not found</p>
      <h1 style={{ fontSize: "var(--step-4)", margin: "12px 0" }}>This page has been passed on.</h1>
      <p className="lede">It may have been removed, archived or never existed.</p>
      <div className="row" style={{ marginTop: 24 }}>
        <Link href="/explore" className="btn">Explore materials</Link>
        <Link href="/" className="btn btn--ghost">Home</Link>
      </div>
    </div>
  );
}
