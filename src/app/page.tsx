import Link from "next/link";
import {
  ArrowRight,
  Boxes,
  Hammer,
  Hand,
  PackageCheck,
  QrCode,
  Recycle,
  Search,
  Tag,
  Trash2,
  Warehouse,
  ScanLine,
  MoveRight,
} from "lucide-react";
import { MaterialCard } from "@/components/MaterialCard";
import { Swatch } from "@/components/Swatch";
import { CATEGORIES } from "@/lib/constants";
import { getRepo } from "@/lib/data";
import { getCurrentUser } from "@/lib/auth";

export default async function Home() {
  const [user, fresh] = await Promise.all([getCurrentUser(), getRepo().listMaterials({ sort: "newest" }).catch(() => [])]);
  const listHref = user ? "/list" : "/join?next=/list";

  return (
    <>
      {/* ── Hero ─────────────────────────────────────────────── */}
      <section className="hero">
        <div className="container hero__grid">
          <div className="fade-in">
            <p className="eyebrow" style={{ marginBottom: 20 }}>
              A campus material exchange for UPES design students
            </p>
            <h1>
              Make more.
              <span className="serif">Waste less.</span>
            </h1>
            <p className="hero__lede">
              OFF-CUT connects the foam board, card, acrylic, timber and fabric left over from one project with the student who
              needs it for the next, right here at UPES. Find it, reserve it, pick it up from the OFF-CUT Station.
            </p>
            <div className="hero__ctas">
              <Link href="/explore" className="btn btn--lg">
                <Search aria-hidden="true" /> Explore Materials
              </Link>
              <Link href={listHref} className="btn btn--lg btn--ghost">
                List Leftover Materials
              </Link>
            </div>
            <div className="hero__meta small muted">
              <span className="row" style={{ gap: 6 }}>
                <Recycle size={16} aria-hidden="true" /> No payments, no checkout — just reuse
              </span>
              <span className="row" style={{ gap: 6 }}>
                <QrCode size={16} aria-hidden="true" /> QR pickup at the station
              </span>
            </div>
          </div>

          <div className="composition" aria-hidden="true">
            <div className="composition__sheet composition__sheet--a" />
            <div className="composition__sheet composition__sheet--b" />
            <div className="composition__sheet composition__sheet--c" />
            <div className="composition__sheet composition__sheet--d" />
            <div className="composition__sheet composition__sheet--e" />
            <div className="composition__cut" />
            <span className="composition__tag" style={{ left: "6%", top: "4%" }}>Corrugated · ~1000 × 700</span>
            <span className="composition__tag" style={{ right: "8%", top: "17%" }}>Foam board · 5 mm</span>
            <span className="composition__tag" style={{ right: "4%", bottom: "11%" }}>Acrylic · 3 mm</span>
            <span className="composition__tag" style={{ left: "8%", top: "56%" }}>Balsa 3 × 3</span>
            <span className="composition__tag" style={{ left: "44%", bottom: "6%", background: "var(--cut)", color: "#fff", borderColor: "var(--cut)", boxShadow: "2px 2px 0 #7a240d" }}>
              Reserved → OC-7KQ4MX
            </span>
            <div className="composition__ruler" />
          </div>
        </div>
      </section>

      {/* ── Problem ───────────────────────────────────────────── */}
      <section className="section" aria-labelledby="problem-title">
        <div className="container">
          <div className="section__head">
            <div>
              <p className="eyebrow">01 — The problem</p>
              <h2 id="problem-title" style={{ marginTop: 12 }}>
                Good material ends up <span className="serif">under a desk.</span>
              </h2>
            </div>
            <p className="lede">
              Every brief needs materials. Every brief leaves some behind. Half sheets, spare strips and unopened packs get stored,
              forgotten or thrown out — while someone down the corridor goes out and buys the same thing new.
            </p>
          </div>
          <div className="problem">
            <article className="problem__card">
              <Trash2 aria-hidden="true" size={22} />
              <h3>After the crit</h3>
              <p className="muted">One student finishes a site model and has leftovers:</p>
              <ul>
                <li>Two and a half sheets of 5 mm foam board</li>
                <li>A bundle of unused balsa strips</li>
                <li>Acrylic offcuts with the film still on</li>
              </ul>
              <p className="muted" style={{ marginTop: 12 }}>Usually: stored, forgotten, or binned.</p>
            </article>
            <div className="problem__arrow" aria-hidden="true">
              <MoveRight />
            </div>
            <article className="problem__card" style={{ borderColor: "var(--ink)" }}>
              <Hammer aria-hidden="true" size={22} />
              <h3>Before the next brief</h3>
              <p className="muted">Another student is about to start a prototype and needs:</p>
              <ul>
                <li>A couple of sheets of foam board for a base</li>
                <li>Thin strips for a structure</li>
                <li>Something clear for glazing</li>
              </ul>
              <p style={{ marginTop: 12, fontWeight: 600 }}>With OFF-CUT: found, reserved, collected.</p>
            </article>
          </div>
          <p className="muted" style={{ marginTop: 24, maxWidth: "70ch" }}>
            The issue isn’t that students waste on purpose. There is simply no organised way to see what already exists on campus.
            OFF-CUT makes leftover studio material as easy to discover as new material.
          </p>
        </div>
      </section>

      {/* ── Loop ──────────────────────────────────────────────── */}
      <section className="section section--ink" aria-labelledby="loop-title">
        <div className="container">
          <div className="section__head">
            <div>
              <p className="eyebrow">02 — The OFF-CUT loop</p>
              <h2 id="loop-title" style={{ marginTop: 12 }}>
                Five steps, <span className="serif">then round again.</span>
              </h2>
            </div>
            <p className="muted">
              Materials keep moving between projects. Every student can be on either side of the exchange — often both in the
              same term.
            </p>
          </div>
          <ol className="loop">
            {[
              { n: "01", t: "Find", d: "Search by material, size, condition and pickup point. Compare what’s available.", I: Search },
              { n: "02", t: "Reserve", d: "Choose how much you need. The quantity is held for you on the spot.", I: Tag },
              { n: "03", t: "Collect", d: "Show your QR code or short code at the OFF-CUT Station and take it away.", I: QrCode },
              { n: "04", t: "Create", d: "Use it in your model, prototype or sample. No receipts, no payment.", I: Hammer },
              { n: "05", t: "Pass on", d: "Leftovers again? List them in a minute and drop them at the station.", I: Recycle },
            ].map(({ n, t, d, I }) => (
              <li key={n}>
                <span className="loop__num">{n}</span>
                <h3>{t}</h3>
                <p>{d}</p>
                <I aria-hidden="true" />
              </li>
            ))}
          </ol>
          <div style={{ marginTop: 32 }}>
            <Link href="/how-it-works" className="link-arrow" style={{ color: "var(--paper)" }}>
              See the full journey <ArrowRight aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* ── Categories ────────────────────────────────────────── */}
      <section className="section" aria-labelledby="cat-title">
        <div className="container">
          <div className="section__head">
            <div>
              <p className="eyebrow">03 — Explore by material</p>
              <h2 id="cat-title" style={{ marginTop: 12 }}>
                The studio, <span className="serif">sorted.</span>
              </h2>
            </div>
            <p className="lede">Seven shelves, the same ones you’ll find at the station. Pick one to see what’s there now.</p>
          </div>
          <div className="cat-grid">
            {CATEGORIES.map((c) => (
              <Link key={c.id} href={`/explore?category=${c.id}`} className="cat-card">
                <div className="cat-card__swatch">
                  <Swatch category={c.id} label={false} />
                </div>
                <div>
                  <div className="cat-card__title">{c.label}</div>
                  <p>{c.blurb}</p>
                </div>
              </Link>
            ))}
          </div>

          {fresh.length > 0 && (
            <div style={{ marginTop: 56 }}>
              <div className="row row--between" style={{ marginBottom: 20 }}>
                <h3 className="section-title" style={{ fontSize: "var(--step-2)" }}>On the shelves now</h3>
                <Link href="/explore" className="link-arrow">
                  View all <ArrowRight aria-hidden="true" />
                </Link>
              </div>
              <div className="material-grid">
                {fresh.slice(0, 4).map((m) => (
                  <MaterialCard key={m.id} m={m} />
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ── Station ───────────────────────────────────────────── */}
      <section className="section section--mat" id="station" aria-labelledby="station-title">
        <div className="container">
          <div className="section__head">
            <div>
              <p className="eyebrow">04 — The OFF-CUT Station</p>
              <h2 id="station-title" style={{ marginTop: 12 }}>
                A real shelf, <span className="serif">on campus.</span>
              </h2>
            </div>
            <p style={{ color: "#c6d6cd", fontSize: "var(--step-1)" }}>
              The website is half of OFF-CUT. The other half is a physical station where materials are dropped off, sorted and
              handed over — so nobody has to arrange meet-ups.
            </p>
          </div>
          <ol className="station-steps">
            <li>
              <Boxes aria-hidden="true" />
              <h3>Drop-off</h3>
              <p>Bring your listed leftovers to the station during opening hours. Staff check they’re clean and usable.</p>
            </li>
            <li>
              <Warehouse aria-hidden="true" />
              <h3>Sort & shelve</h3>
              <p>Materials are sorted by category and given a shelf location, so they’re easy to find later.</p>
            </li>
            <li>
              <PackageCheck aria-hidden="true" />
              <h3>Live inventory</h3>
              <p>Station staff keep quantities and availability up to date, so what you see online is what’s on the shelf.</p>
            </li>
            <li>
              <ScanLine aria-hidden="true" />
              <h3>QR pickup</h3>
              <p>Show your pickup code. Staff scan it, check the reservation and hand the material over. Done.</p>
            </li>
          </ol>
        </div>
      </section>

      {/* ── Community ─────────────────────────────────────────── */}
      <section className="section" aria-labelledby="community-title">
        <div className="container">
          <div className="section__head">
            <div>
              <p className="eyebrow">05 — Community</p>
              <h2 id="community-title" style={{ marginTop: 12 }}>
                Everyone has <span className="serif">leftovers.</span>
              </h2>
            </div>
            <p className="lede">
              The loop only works if people put things back into it. You don’t need a lot — one half-sheet listed is one less
              bought new. Open to UPES students with a <span className="mono">@stu.upes.ac.in</span> email.
            </p>
          </div>
          <div className="grid-2">
            {[
              { I: Tag, t: "List as you tidy", d: "End of a project? Take two minutes to photograph and list what’s left before it disappears into a locker." },
              { I: Hand, t: "Reserve only what you need", d: "Take the quantity you’ll actually use so the rest stays available for someone else." },
              { I: Recycle, t: "Close the loop", d: "Collect on time, and pass on what remains when you’re done. Cancel if plans change so it goes back on the shelf." },
            ].map(({ I, t, d }) => (
              <div key={t} className="panel">
                <I aria-hidden="true" size={22} />
                <h3 className="h3" style={{ margin: "12px 0 6px" }}>{t}</h3>
                <p className="muted">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ───────────────────────────────────────────────── */}
      <section className="cta-band" aria-labelledby="cta-title">
        <div className="container">
          <p className="eyebrow" style={{ marginBottom: 16 }}>Join the OFF-CUT community at UPES</p>
          <h2 id="cta-title">
            Make more.
            <br />
            <span className="serif" style={{ color: "var(--cut)", fontWeight: 400 }}>Waste less.</span>
          </h2>
          <div className="row" style={{ justifyContent: "center", marginTop: 32 }}>
            {user ? (
              <>
                <Link href="/dashboard" className="btn btn--lg">Go to your dashboard</Link>
                <Link href="/list" className="btn btn--lg btn--ghost">List Material</Link>
              </>
            ) : (
              <>
                <Link href="/join" className="btn btn--lg btn--accent">Join OFF-CUT</Link>
                <Link href="/explore" className="btn btn--lg btn--ghost">Explore first</Link>
              </>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
