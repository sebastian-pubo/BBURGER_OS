import { brand } from "@/lib/domain";

export default function HomePage() {
  return (
    <main>
      <div className="shell">
        <section className="hero">
          <div className="brand-row">
            <span className="eyebrow">{brand.name} OS</span>
          </div>
          <div className="logo-lockup">
            <img alt="BBURGER logo" src={brand.logoUrl} />
          </div>
          <div className="hero-copy">
            <h1>Smash burgers, fries, and a fast arcade-style till flow.</h1>
            <p>
              Built for BBURGER with quick cashier ordering, one kitchen display, and live updates
              across iPad and Android tablets.
            </p>
            <p className="tagline">{brand.tagline}</p>
          </div>
          <div className="nav">
            <a className="primary" href="/pos">
              Open POS
            </a>
            <a className="secondary" href="/kds">
              Open KDS
            </a>
            <a className="secondary" href="/reports">
              Open Reports
            </a>
          </div>
          <div className="info-strip">
            <a className="info-card info-link" href={brand.websiteUrl} target="_blank" rel="noreferrer">
              <small>Website</small>
              <strong>{brand.websiteLabel}</strong>
            </a>
            <div className="info-card">
              <small>Contact</small>
              <strong>{brand.phone}</strong>
            </div>
            <div className="info-card">
              <small>Location</small>
              <strong>{brand.address}</strong>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}