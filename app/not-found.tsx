import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export default function NotFound() {
  return (
    <main className="ds-container ds-section">
      <section className="ds-card ds-setup-card" style={{ maxWidth: 560, margin: '0 auto', textAlign: 'center' }}>
        <p className="ds-muted" style={{ fontSize: '0.88rem', fontWeight: 600 }}>
          404 · Page not found
        </p>
        <h1>We could not find that page</h1>
        <p className="ds-muted">
          The link may be outdated or the listing may no longer be available. Browse fundis in Juja and nearby estates
          or head back home.
        </p>
        <div className="ds-actions-row" style={{ justifyContent: 'center', paddingTop: 8 }}>
          <Link className="ds-btn ds-btn-primary" href="/browse">
            Browse services
          </Link>
          <Link className="ds-btn ds-btn-secondary" href="/">
            <ArrowLeft size={16} aria-hidden="true" />
            Back home
          </Link>
        </div>
      </section>
    </main>
  );
}
