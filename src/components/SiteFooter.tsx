import Link from "next/link";
import { Wordmark } from "./Wordmark";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div style={{ gridColumn: "span 2", minWidth: 0 }}>
            <Wordmark />
            <p className="muted" style={{ marginTop: 12, maxWidth: "36ch" }}>
              Make more. Waste less. A campus exchange for leftover studio materials.
            </p>
          </div>
          <div>
            <h4>Use</h4>
            <ul>
              <li><Link href="/explore">Explore</Link></li>
              <li><Link href="/list">List Material</Link></li>
              <li><Link href="/how-it-works">How It Works</Link></li>
              <li><Link href="/how-it-works#station">OFF-CUT Station</Link></li>
            </ul>
          </div>
          <div>
            <h4>About</h4>
            <ul>
              <li><Link href="/about">About</Link></li>
              <li><Link href="/contact">Contact</Link></li>
              <li><Link href="/join">Join OFF-CUT</Link></li>
            </ul>
          </div>
          <div>
            <h4>Policies</h4>
            <ul>
              <li><Link href="/privacy">Privacy Policy</Link></li>
              <li><Link href="/terms">Terms</Link></li>
              <li><Link href="/terms#guidelines">Listing guidelines</Link></li>
            </ul>
          </div>
        </div>
        <div className="footer-base">
          <span>OFF-CUT — a student design venture.</span>
          <span className="mono">Find → Reserve → Collect → Create → Pass on</span>
        </div>
      </div>
    </footer>
  );
}
