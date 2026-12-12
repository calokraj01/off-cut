"use client";

import Link from "next/link";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="container page" style={{ minHeight: "50vh" }}>
      <p className="eyebrow">Something went wrong</p>
      <h1 style={{ fontSize: "var(--step-4)", margin: "12px 0" }}>That didn’t cut cleanly.</h1>
      <p className="lede">An unexpected error happened. Your data is safe — try again, or head back.</p>
      <div className="row" style={{ marginTop: 24 }}>
        <button className="btn" onClick={() => reset()}>Try again</button>
        <Link href="/" className="btn btn--ghost">Home</Link>
      </div>
    </div>
  );
}
