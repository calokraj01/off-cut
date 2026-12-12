import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "About", description: "Why OFF-CUT exists." };

export default function About() {
  return (
    <section className="section">
      <div className="container prose" style={{ maxWidth: 720 }}>
        <p className="eyebrow">About OFF-CUT</p>
        <h1>Make more. <span className="serif">Waste less.</span></h1>
        <p className="lede">
          Design studios run on sheet materials — foam board, card, MDF, acrylic, fabric. Projects rarely use a whole sheet, and the rest often ends up
          in a bin at the end of term while the next student buys the same thing new.
        </p>
        <h2>Built for UPES</h2>
        <p>
          This OFF-CUT is set up for students of <strong>UPES</strong> (University of Petroleum and Energy Studies). Sign-up is limited to UPES student email
          addresses (<span className="mono">@stu.upes.ac.in</span>), so every listing and every reservation comes from someone on the same campus.
          It’s a student-built platform for UPES design students; it doesn’t claim an official university partnership or endorsement.
        </p>
        <h2>What OFF-CUT does</h2>
        <p>
          OFF-CUT is a campus exchange for leftover making materials. Students list what they don’t need, others reserve it, and a staffed
          station hands it over with a verifiable pickup code. Nothing is bought or sold.
        </p>
        <h2>Principles</h2>
        <ul>
          <li><strong>Accurate listings.</strong> Quantity, size and condition come from the person listing. The optional writing assistant can suggest a category or tidy a description, but it never invents measurements, quantities or condition, and nothing is published without the student pressing publish.</li>
          <li><strong>Privacy by default.</strong> Other students only see a first name and surname initial plus department. Pickup codes contain no personal data.</li>
          <li><strong>Honest numbers.</strong> Reports count what happens on the platform — listings, reservations, collections. We don’t claim environmental savings we haven’t measured.</li>
        </ul>
        <h2>Status</h2>
        <p>
          OFF-CUT is a new platform. Listings marked <em>Sample</em> are demonstration content, not real materials. We haven’t published user-research
          results or partnerships; when there are some, they’ll be here.
        </p>
        <p><Link href="/how-it-works" className="link">See how it works</Link> · <Link href="/contact" className="link">Get in touch</Link></p>
      </div>
    </section>
  );
}
