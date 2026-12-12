import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Privacy policy" };

export default function Privacy() {
  return (
    <section className="section">
      <div className="container prose" style={{ maxWidth: 720 }}>
        <p className="eyebrow">Privacy policy</p>
        <h1>Privacy</h1>
        <p className="small muted">This is the platform’s default policy. The institution operating OFF-CUT should review it and add its own data-controller details before launch.</p>
        <h2>What we collect</h2>
        <ul>
          <li><strong>Account:</strong> full name, university email, department and year of study. Passwords are handled by the authentication provider and are never stored by OFF-CUT in readable form.</li>
          <li><strong>Listings:</strong> what you list, including photos you upload. Don’t photograph people or personal documents.</li>
          <li><strong>Activity:</strong> reservations, pickups, notifications and an activity log used for moderation and to resolve disputes.</li>
        </ul>
        <h2>Who sees what</h2>
        <ul>
          <li>Other students see your first name, surname initial and department next to your listings — never your email.</li>
          <li>The person whose material you reserve sees the same short name on the request.</li>
          <li>Station staff see what they need to run the station: reservations, listings and the activity log. Super admins can see account emails to manage access.</li>
          <li>Your pickup QR code holds a random token only. It identifies the reservation to staff after a server-side check, not you.</li>
        </ul>
        <h2>Optional writing assistant</h2>
        <p>If the operator enables it, pressing “Ask AI” on the listing form sends the name, category and description you’ve typed to an AI provider to suggest a category, keywords and a tidier description. Nothing is sent unless you press the button, and suggestions are only applied if you choose to.</p>
        <h2>Cookies</h2>
        <p>We use only the cookies needed to keep you signed in. No advertising or tracking cookies.</p>
        <h2>Your choices</h2>
        <p>You can edit your profile at any time from <Link href="/profile" className="link">your profile</Link>, and archive or delete your listings. To close your account or request a copy of your data, <Link href="/contact" className="link">contact the station team</Link>.</p>
      </div>
    </section>
  );
}
