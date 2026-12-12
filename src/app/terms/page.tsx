import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Terms of use" };

export default function Terms() {
  return (
    <section className="section">
      <div className="container prose" style={{ maxWidth: 720 }}>
        <p className="eyebrow">Terms of use</p>
        <h1>Terms</h1>
        <p className="small muted">Default terms for this platform. The operating institution should review them before launch.</p>
        <h2>The service</h2>
        <p>OFF-CUT lets members of the university pass on spare making materials for free. There are no payments, sales or swaps for money on the platform.</p>
        <h2>Your account</h2>
        <ul>
          <li>Use your own university details and keep your password private.</li>
          <li>Your pickup code is for your reservation only. Don’t share it.</li>
          <li>Station staff can suspend accounts that break these terms.</li>
        </ul>
        <h2>Listings and reservations</h2>
        <ul>
          <li>Describe materials honestly — quantity, size and condition.</li>
          <li>Only reserve what you’ll actually use, and collect within the pickup window or cancel so others can have it.</li>
          <li>Materials are passed on as they are. Check them at handover.</li>
        </ul>
        <h2 id="guidelines">Community guidelines</h2>
        <p>Allowed: offcuts, spare sheets, unused supplies, fabric remnants, model-making parts and similar studio materials.</p>
        <p>Not allowed:</p>
        <ul>
          <li>Hazardous materials: solvents, aerosols, resins, chemicals, sharps, broken glass, batteries, anything contaminated.</li>
          <li>Items for sale, rented items, or anything that isn’t yours to give.</li>
          <li>Personal information, offensive content or photos of people in listings.</li>
        </ul>
        <p>Staff may reject or archive listings that don’t follow these guidelines.</p>
        <p><Link href="/how-it-works" className="link">How it works</Link> · <Link href="/privacy" className="link">Privacy policy</Link></p>
      </div>
    </section>
  );
}
