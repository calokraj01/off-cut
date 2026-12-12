import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Hand, PackageOpen, QrCode, Recycle, Scale, Search } from "lucide-react";

export const metadata: Metadata = { title: "How it works", description: "Find, reserve and collect leftover studio materials through OFF-CUT." };

const STEPS = [
  { I: Search, t: "Discover", d: "Search the shelves by material, size or project. Filter by category, condition, availability and pickup point." },
  { I: Scale, t: "Compare", d: "Every listing shows quantity, dimensions, condition, photos and where it’s collected from — so you know it fits before you walk over." },
  { I: Hand, t: "Reserve", d: "Ask for the amount you need. Quantity is held for you immediately, so nobody else can take the same sheets." },
  { I: QrCode, t: "Pick up", d: "Once confirmed you get a QR code and a short code like OC-7K2QF9. Show either at the station; staff verify it and hand over." },
  { I: PackageOpen, t: "Use", d: "Make the model, the prototype, the sample. Leftovers from a real project are exactly what OFF-CUT is for." },
  { I: Recycle, t: "Pass on", d: "Still have offcuts at the end? List them in a minute and they go back on the shelf for the next person." },
];

export default function HowItWorks() {
  return (
    <>
      <section className="section">
        <div className="container">
          <p className="eyebrow">How it works</p>
          <h1 style={{ fontSize: "var(--step-5)", maxWidth: "16ch", margin: "12px 0 16px" }}>From someone’s leftovers to your next model.</h1>
          <p className="lede" style={{ maxWidth: "60ch" }}>OFF-CUT is free to use. There’s no buying or selling — just materials moving from a studio that doesn’t need them to one that does.</p>
        </div>
      </section>
      <section className="section section--ink" aria-label="Six steps">
        <div className="container">
          <ol className="loop">
            {STEPS.map(({ I, t, d }, i) => (
              <li key={t}>
                <span className="loop__num">{String(i + 1).padStart(2, "0")}</span>
                <h3>{t}</h3>
                <p>{d}</p>
                <I aria-hidden="true" />
              </li>
            ))}
          </ol>
        </div>
      </section>
      <section className="section section--mat" id="station">
        <div className="container split">
          <div>
            <p className="eyebrow">The OFF-CUT Station</p>
            <h2 className="section-title" style={{ margin: "10px 0 14px" }}>A staffed shelf, not a pile in the corridor.</h2>
            <p style={{ maxWidth: "52ch" }}>
              Station staff keep materials sorted, record which shelf each item is on, confirm reservations and check pickup codes at handover.
              Codes are validated on the server, so a screenshot of someone else’s pass won’t work after it has been used.
            </p>
          </div>
          <ul className="stack small" style={{ listStyle: "none", padding: 0 }}>
            <li><strong>Reservation states.</strong> Pending → Confirmed → Ready for pickup → Collected. Requests can be cancelled, and unclaimed ones expire after the pickup window so the material goes back on the shelf.</li>
            <li><strong>What the QR code contains.</strong> A random token and nothing else — no name, email or student number.</li>
            <li><strong>Missed your slot?</strong> Reserve again if it’s still available. Nothing is charged.</li>
          </ul>
        </div>
      </section>
      <section className="section">
        <div className="container row" style={{ gap: 12 }}>
          <Link href="/explore" className="btn btn--lg">Explore materials <ArrowRight aria-hidden="true" /></Link>
          <Link href="/list" className="btn btn--lg btn--quiet">List leftovers</Link>
          <Link href="/terms#guidelines" className="link">Community guidelines</Link>
        </div>
      </section>
    </>
  );
}
