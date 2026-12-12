import type { Metadata } from "next";
import Link from "next/link";
import { Mail, MapPin } from "lucide-react";
import { getRepo } from "@/lib/data";
import { CONTACT_EMAIL } from "@/lib/config";

export const metadata: Metadata = { title: "Contact" };

export default async function Contact() {
  const locations = await getRepo().listLocations();
  return (
    <section className="section">
      <div className="container" style={{ maxWidth: 820 }}>
        <p className="eyebrow">Contact</p>
        <h1 style={{ fontSize: "var(--step-4)", margin: "10px 0 16px" }}>Talk to the station team</h1>
        <p className="lede" style={{ marginBottom: 28 }}>Questions about a reservation, a listing that looks wrong, or your account — the station team can help.</p>
        <div className="grid-2" style={{ alignItems: "start" }}>
          <section className="panel">
            <div className="panel__head"><h2><Mail size={18} aria-hidden="true" /> Email</h2></div>
            {CONTACT_EMAIL ? (
              <p><a href={`mailto:${CONTACT_EMAIL}`} className="link">{CONTACT_EMAIL}</a></p>
            ) : (
              <p className="small muted">This installation hasn’t set a contact email yet (operators: set <span className="mono">NEXT_PUBLIC_CONTACT_EMAIL</span>). Please visit a station desk instead.</p>
            )}
            <p className="small muted" style={{ marginTop: 12 }}>About a specific reservation? Include its reference (RES-…) from the reservation page — never send your pickup code.</p>
          </section>
          <section className="panel">
            <div className="panel__head"><h2><MapPin size={18} aria-hidden="true" /> Station desks</h2></div>
            {locations.length === 0 ? (
              <p className="small muted">No station locations have been set up yet.</p>
            ) : (
              <ul className="stack" style={{ listStyle: "none", padding: 0, margin: 0 }}>
                {locations.map((l) => (
                  <li key={l.id}>
                    <strong>{l.name}</strong>
                    <div className="small muted">{l.location_details}{l.opening_hours ? ` · ${l.opening_hours}` : ""}</div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        <p className="small" style={{ marginTop: 24 }}>See also: <Link href="/how-it-works" className="link">How it works</Link> · <Link href="/privacy" className="link">Privacy</Link></p>
      </div>
    </section>
  );
}
