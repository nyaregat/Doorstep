'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, MapPin } from 'lucide-react';
import { getCategoryBrowseUrl, HOMEPAGE_CATEGORIES } from '@/lib/kenya';
import { Reveal, StaggerGrid, StaggerItem, PageFade } from '@/components/motion';
import { SearchBar } from '@/components/ui/search-bar';
import { CategoryCard } from '@/components/cards/category-card';
import { ProfessionalCard, type ProfessionalCardData } from '@/components/cards/professional-card';

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Search in Juja & nearby',
    text: 'Pick a service and estate across Juja, Kalimoni, Highpoint, Gachororo, Juja South, Witeithie, Ruiru, or Thika.',
  },
  {
    step: '02',
    title: 'Compare & request a quote',
    text: 'Compare starting prices in KES, check availability, and send a quote request.',
  },
  {
    step: '03',
    title: 'Agree on terms directly',
    text: 'Review the fundi’s quote, confirm scope and timing, and pay directly on agreed terms. Doorstep does not collect online payments or hold escrow.',
  },
] as const;

const WHY_DOORSTEP = [
  {
    title: 'Find local service professionals',
    text: 'Doorstep connects customers with local service professionals for home and business needs.',
  },
  {
    title: 'Focused on Juja and nearby estates',
    text: 'Starting locally keeps listings practical and relevant for households and businesses around Juja, Ruiru, and Thika.',
  },
  {
    title: 'Clear KES starting prices',
    text: 'See starting prices in KES and request a written quote before work begins. Genuine portfolio photos always take precedence over trade fallback images.',
  },
  {
    title: 'No online payments or escrow',
    text: 'Doorstep does not process M-Pesa/card payments or hold escrow today. You confirm scope and pay the fundi directly.',
  },
] as const;

const FAQ_ITEMS = [
  {
    q: 'Where does Doorstep operate?',
    a: 'Coverage starts in Juja and nearby estates — including Kalimoni, Highpoint, Gachororo, Juja South, Gate A, Gate C, Witeithie, Murera, Ruiru, and Thika.',
  },
  {
    q: 'How do payments work?',
    a: 'Doorstep does not collect online payments, process M-Pesa checkout, or hold escrow. You agree on final scope, timing, and payment directly with your chosen fundi.',
  },
  {
    q: 'Are providers checked before they appear publicly?',
    a: 'Doorstep displays provider details and available verification indicators from live records. Review the profile and agree on scope and terms directly.',
  },
  {
    q: 'Which services are included at launch?',
    a: 'Doorstep starts with eight core categories: Plumbing, Electrical, Carpentry, Masonry, Cleaning, Moving, Gardening, and General help.',
  },
  {
    q: 'Can I ask for a quote before booking?',
    a: 'Yes. Compare starting prices in KES, check availability, and send a quote request on any listed provider’s profile. Any revised quote requires your approval before taking effect.',
  },
] as const;

export function HomeClient({
  featuredProfessionals,
  hasLiveListings,
}: {
  featuredProfessionals: ProfessionalCardData[];
  hasLiveListings: boolean;
}) {
  return (
    <PageFade>
      <main id="top">
        {/* Hero */}
        <section className="ds-hero">
          <div className="ds-container ds-hero-grid">
            <div className="ds-hero-copy">
              <h1>Find reliable fundis in Juja and nearby.</h1>
              <p className="ds-hero-lead">
                Compare starting prices in KES, check availability, and send a quote request. Starting in Juja and
                nearby estates — no online payments or escrow.
              </p>

              <SearchBar />

              <div className="ds-hero-pills">
                <span>Popular categories:</span>
                {HOMEPAGE_CATEGORIES.slice(0, 5).map((cat) => (
                  <Link key={cat.slug} className="ds-chip" href={getCategoryBrowseUrl(cat)}>
                    {cat.displayName}
                  </Link>
                ))}
              </div>
            </div>

            <div className="ds-hero-media">
              <div className="ds-hero-photo-main">
                <Image
                  src="/images/hero-main.jpg"
                  alt="Electrician installing pendant lighting in a home"
                  fill
                  priority
                  sizes="(max-width: 980px) 100vw, 48vw"
                  style={{ objectFit: 'cover' }}
                />
              </div>
              <div className="ds-hero-caption">
                <MapPin size={16} aria-hidden="true" />
                <span>Starting in Juja &amp; nearby estates · Prices in KES</span>
              </div>
            </div>
          </div>
        </section>

        {/* Service Categories */}
        <section id="explore" className="ds-section">
          <div className="ds-container">
            <Reveal>
              <div className="ds-section-head">
                <div>
                  <h2>Eight core services for Juja homes</h2>
                  <p>
                    Browse local fundis for everyday repairs, upkeep, and moving help.
                  </p>
                </div>
                <Link className="ds-btn ds-btn-secondary" href="/browse">
                  View directory
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </div>
            </Reveal>

            <StaggerGrid className="ds-cat-grid">
              {HOMEPAGE_CATEGORIES.map((category) => (
                <StaggerItem key={category.slug}>
                  <CategoryCard category={category} />
                </StaggerItem>
              ))}
            </StaggerGrid>
          </div>
        </section>

        {/* Featured professionals — shown only when live eligible records exist. */}
        {hasLiveListings && (
          <section id="featured" className="ds-section" style={{ background: 'var(--bg-elevated)' }}>
            <div className="ds-container">
              <Reveal>
                <div className="ds-section-head">
                  <div>
                    <h2>Local fundis</h2>
                    <p>
                      Local providers currently accepting booking and quotation requests in Juja and nearby estates.
                    </p>
                  </div>
                  <Link className="ds-btn ds-btn-primary" href="/browse">
                    Browse all
                  </Link>
                </div>
              </Reveal>

              <StaggerGrid className="ds-pro-grid">
                {featuredProfessionals.map((pro) => (
                  <StaggerItem key={`${pro.source}-${pro.id}`}>
                    <ProfessionalCard item={pro} />
                  </StaggerItem>
                ))}
              </StaggerGrid>
            </div>
          </section>
        )}

        {/* How Doorstep Works */}
        <section id="how-it-works" className="ds-section">
          <div className="ds-container">
            <Reveal>
              <div className="ds-section-head">
                <div>
                  <h2>How Doorstep works</h2>
                  <p>
                    Compare starting prices in KES, check availability, and send a quote request.
                  </p>
                </div>
              </div>
            </Reveal>

            <StaggerGrid className="ds-steps-grid">
              {HOW_IT_WORKS.map((item) => (
                <StaggerItem key={item.step}>
                  <article className="ds-step-card">
                    <div className="ds-step-num">
                      <span>{item.step}</span>
                    </div>
                    <h3>{item.title}</h3>
                    <p className="ds-muted">{item.text}</p>
                  </article>
                </StaggerItem>
              ))}
            </StaggerGrid>
          </div>
        </section>

        {/* Why Doorstep */}
        <section id="why-doorstep" className="ds-section" style={{ background: 'var(--bg-elevated)' }}>
          <div className="ds-container">
            <Reveal>
              <div className="ds-section-head">
                <div>
                  <h2>Built for Juja and nearby estates</h2>
                  <p>
                    Practical local listings with clear disclosures before you agree on any job.
                  </p>
                </div>
              </div>
            </Reveal>

            <StaggerGrid className="ds-pillars-grid">
              {WHY_DOORSTEP.map((pillar) => (
                <StaggerItem key={pillar.title}>
                  <article className="ds-pillar-card">
                    <h3>{pillar.title}</h3>
                    <p className="ds-muted" style={{ fontSize: '0.92rem' }}>
                      {pillar.text}
                    </p>
                  </article>
                </StaggerItem>
              ))}
            </StaggerGrid>
          </div>
        </section>

        {/* About & FAQ */}
        <section id="about" className="ds-section">
          <div className="ds-container ds-faq-grid">
            <Reveal>
              <div style={{ display: 'grid', gap: 14 }}>
                <h2 id="faq">Questions before you book or list</h2>
                <p className="ds-muted">
                  Doorstep starts in Juja and nearby estates, connecting households and small businesses with fundis in
                  plumbing, electrical, carpentry, masonry, cleaning, moving, gardening, and general help.
                </p>
                <div className="ds-actions-row" style={{ paddingTop: 6 }}>
                  <Link className="ds-btn ds-btn-secondary ds-btn-sm" href="/terms">
                    Terms &amp; Conditions
                  </Link>
                  <Link className="ds-btn ds-btn-ghost ds-btn-sm" href="/privacy">
                    Privacy Policy
                  </Link>
                </div>
              </div>
            </Reveal>

            <div className="ds-faq-list">
              {FAQ_ITEMS.map((item) => (
                <details className="ds-faq-item" key={item.q}>
                  <summary>{item.q}</summary>
                  <p>{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Become a Provider CTA */}
        <section id="become-provider" className="ds-section-tight">
          <div className="ds-container">
            <Reveal>
              <div className="ds-provider-banner">
                <div className="ds-provider-banner-media">
                  <Image
                    src="/images/provider-cta.jpg"
                    alt="Carpenter standing in a woodworking workshop"
                    fill
                    sizes="(max-width: 860px) 100vw, 48vw"
                    style={{ objectFit: 'cover' }}
                  />
                </div>
                <div className="ds-provider-banner-copy">
                  <h2>Work in Juja? List your trade.</h2>
                  <p>
                    Create a provider account, submit required credentials for review, publish starting prices in KES,
                    and respond to quote requests from households in Juja and nearby estates.
                  </p>
                  <div className="ds-actions-row" style={{ paddingTop: 8 }}>
                    <Link className="ds-btn ds-btn-primary ds-btn-lg" href="/register?role=provider">
                      Become a Provider
                      <ArrowRight size={17} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        </section>
      </main>
    </PageFade>
  );
}
