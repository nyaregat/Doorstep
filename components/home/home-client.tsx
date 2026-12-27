'use client';

import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  MapPin,
  MessageSquare,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { HOMEPAGE_CATEGORIES, QUICK_AREA_FILTERS, getCategoryBrowseUrl } from '@/lib/kenya';
import { Reveal, StaggerGrid, StaggerItem, PageFade } from '@/components/motion';
import { SearchBar } from '@/components/ui/search-bar';
import { CategoryCard } from '@/components/cards/category-card';
import { ProfessionalCard, type ProfessionalCardData } from '@/components/cards/professional-card';

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Discover',
    text: 'Find the right professional by service, Kenyan neighbourhood, starting price, and availability.',
    icon: Compass,
  },
  {
    step: '02',
    title: 'Connect',
    text: 'Review their work portfolio, transparent starting prices, and customer feedback, then send a request or ask for a quote.',
    icon: MessageSquare,
  },
  {
    step: '03',
    title: 'Get it done',
    text: 'Agree on the scope, timing, and final terms directly inside your request workspace and track progress to completion.',
    icon: CheckCircle2,
  },
] as const;

const WHY_DOORSTEP = [
  {
    title: 'Register and get reviewed',
    text: 'Providers create an account, complete their profile, and submit the required credentials for compliance review before approval.',
    icon: ShieldCheck,
  },
  {
    title: 'Discover local help',
    text: 'Search for skilled professionals across Kenyan towns and neighbourhoods using service and location filters.',
    icon: Search,
  },
  {
    title: 'Choose a nearby professional',
    text: 'Compare available local profiles, starting prices, service scopes, and genuine portfolio information before contacting them.',
    icon: MapPin,
  },
  {
    title: 'Request service conveniently',
    text: 'Send a booking or quotation request with your job details, preferred date, and neighbourhood in one clear workspace.',
    icon: MessageSquare,
  },
] as const;

const FAQ_ITEMS = [
  {
    q: 'How does Doorstep work for Kenyan customers?',
    a: 'Search by service and area — from Westlands and Kilimani to Nyali, Kisumu, or Nakuru — compare starting prices in KES, review profiles and portfolios, and send a booking or quotation request directly.',
  },
  {
    q: 'How do payments and M-Pesa work?',
    a: 'Doorstep does not collect online payments, hold escrow, or charge card/M-Pesa fees on the platform. You agree on final scope and payment terms directly with your chosen professional.',
  },
  {
    q: 'Are all service providers verified?',
    a: 'No verification badge is shown unless Doorstep’s compliance team has actually reviewed and approved the provider’s credential record. Only live provider records can receive a verified badge.',
  },
  {
    q: 'How do service providers join Doorstep?',
    a: 'Create a provider account, complete your business profile, publish services with KES starting prices, set your weekly EAT hours, and upload genuine portfolio photos from your workspace.',
  },
  {
    q: 'Can I request a custom quote before booking?',
    a: 'Yes. On any live professional’s profile, choose "Request a Quote" to describe the job, your neighbourhood, and preferred date. The provider can respond with a formal KES quote you can accept or decline.',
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
              <span className="ds-eyebrow">
                <span className="ds-eyebrow-dot" aria-hidden="true" />
                Kenya’s local service marketplace
              </span>
              <h1>Find trusted local tradespeople near you.</h1>
              <p className="ds-hero-lead">
                Direct quotes from local professionals for repairs, cleaning, moving and everyday home services.
              </p>

              <SearchBar />

              <div className="ds-hero-pills">
                <span>Popular services:</span>
                {HOMEPAGE_CATEGORIES.map((category) => (
                  <Link
                    key={category.slug}
                    className="ds-chip"
                    href={getCategoryBrowseUrl(category)}
                  >
                    {category.displayName}
                  </Link>
                ))}
              </div>

              <div className="ds-actions-row" style={{ paddingTop: 6 }}>
                <Link className="ds-btn ds-btn-primary ds-btn-lg" href="/browse">
                  Find a Professional
                  <ArrowRight size={17} aria-hidden="true" />
                </Link>
                <Link className="ds-btn ds-btn-secondary ds-btn-lg" href="/register?role=provider">
                  Become a Provider
                </Link>
              </div>
            </div>

          </div>
        </section>

        {/* Popular Service Categories */}
        <section id="explore" className="ds-section">
          <div className="ds-container">
            <Reveal>
              <div className="ds-section-head">
                <div>
                  <span className="ds-eyebrow">Service directory</span>
                  <h2>What can we help with?</h2>
                  <p>
                    Find trusted local help for repairs, cleaning, moving and everyday home tasks.
                  </p>
                </div>
                <Link className="ds-btn ds-btn-secondary" href="/browse">
                  View all services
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

        {/* Featured Professionals — shown only when live records exist */}
        {hasLiveListings && (
          <section id="featured" className="ds-section" style={{ background: 'var(--bg-elevated)' }}>
          <div className="ds-container">
            <Reveal>
              <div className="ds-section-head">
                <div>
                  <span className="ds-eyebrow">
                    Marketplace directory
                  </span>
                  <h2>Featured professionals</h2>
                  <p>
                    Approved local professionals currently accepting booking and quotation requests on Doorstep.
                  </p>
                </div>
                <Link className="ds-btn ds-btn-primary" href="/browse">
                  Find a Professional
                </Link>
              </div>
            </Reveal>

            <div className="ds-marketplace-layout">
              <aside className="ds-marketplace-aside" aria-label="Marketplace filters">
                <div>
                  <p className="ds-aside-title">How it works</p>
                  <ol className="ds-aside-steps">
                    <li><span>1</span>Describe your job</li>
                    <li><span>2</span>Request a direct quote</li>
                    <li><span>3</span>Agree terms directly with your pro</li>
                  </ol>
                </div>
                <div>
                  <p className="ds-aside-title">Area filters</p>
                  <div className="ds-aside-links">
                    {QUICK_AREA_FILTERS.slice(0, 6).map((area) => (
                      <Link key={area.label} href={area.value ? `/browse?location=${encodeURIComponent(area.value)}` : '/browse'}>
                        {area.label}
                      </Link>
                    ))}
                  </div>
                </div>
                <div className="ds-aside-note">
                  <ShieldCheck size={17} aria-hidden="true" />
                  <p>Approval badges appear only on provider records reviewed by Doorstep.</p>
                </div>
              </aside>
              <StaggerGrid className="ds-pro-grid">
                {featuredProfessionals.map((pro) => (
                  <StaggerItem key={`${pro.source}-${pro.id}`}>
                    <ProfessionalCard item={pro} />
                  </StaggerItem>
                ))}
              </StaggerGrid>
            </div>
          </div>
          </section>
        )}

        {/* How Doorstep Works */}
        <section id="how-it-works" className="ds-section">
          <div className="ds-container">
            <Reveal>
              <div className="ds-section-head">
                <div>
                  <span className="ds-eyebrow">Simple 3-step workflow</span>
                  <h2>How Doorstep works</h2>
                  <p>
                    From initial search to completed job, keep scope, timing, and quotes clear in one place.
                  </p>
                </div>
              </div>
            </Reveal>

            <StaggerGrid className="ds-steps-grid">
              {HOW_IT_WORKS.map((item) => {
                const Icon = item.icon;
                return (
                  <StaggerItem key={item.step}>
                    <article className="ds-step-card">
                      <div className="ds-step-num">
                        <span>{item.step}</span>
                        <Icon size={22} aria-hidden="true" />
                      </div>
                      <h3>{item.title}</h3>
                      <p className="ds-muted">{item.text}</p>
                    </article>
                  </StaggerItem>
                );
              })}
            </StaggerGrid>
          </div>
        </section>

        {/* Why Choose Doorstep */}
        <section id="why-doorstep" className="ds-section" style={{ background: 'var(--bg-elevated)' }}>
          <div className="ds-container">
            <Reveal>
              <div className="ds-section-head">
                <div>
                  <span className="ds-eyebrow">Built for clarity and trust</span>
                  <h2>Why choose Doorstep?</h2>
                  <p>
                    Honest professional listings without inflated claims — every badge, quote, and review stays backed by
                    real records.
                  </p>
                </div>
              </div>
            </Reveal>

            <StaggerGrid className="ds-pillars-grid">
              {WHY_DOORSTEP.map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <StaggerItem key={pillar.title}>
                    <article className="ds-pillar-card">
                      <div className="ds-pillar-icon" aria-hidden="true">
                        <Icon size={20} />
                      </div>
                      <h3>{pillar.title}</h3>
                      <p className="ds-muted" style={{ fontSize: '0.92rem' }}>
                        {pillar.text}
                      </p>
                    </article>
                  </StaggerItem>
                );
              })}
            </StaggerGrid>
          </div>
        </section>

        {/* About & Help Centre FAQ */}
        <section id="about" className="ds-section">
          <div className="ds-container ds-faq-grid">
            <Reveal>
              <div style={{ display: 'grid', gap: 14 }}>
                <span className="ds-eyebrow">About Doorstep · Help Centre</span>
                <h2 id="faq">Clear answers before you book or list</h2>
                <p className="ds-muted">
                  Doorstep connects Kenyan households and businesses with skilled tradespeople — from plumbers and
                  electricians to carpenters, stylists, mechanics, and technicians — through structured requests and
                  transparent communication.
                </p>
                <div className="ds-actions-row" style={{ paddingTop: 6 }}>
                  <Link className="ds-btn ds-btn-secondary ds-btn-sm" href="/terms">
                    Marketplace Terms
                  </Link>
                  <Link className="ds-btn ds-btn-ghost ds-btn-sm" href="/privacy">
                    Privacy Information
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
                    alt="Kenyan master carpenter standing in his sunlit woodworking workshop"
                    fill
                    sizes="(max-width: 860px) 100vw, 48vw"
                    style={{ objectFit: 'cover' }}
                  />
                </div>
                <div className="ds-provider-banner-copy">
                  <span className="ds-eyebrow">
                    For Kenyan tradespeople &amp; specialists
                  </span>
                  <h2>Build a local reputation. Grow your work.</h2>
                  <p>
                    Create your provider account, complete your profile and submit the required credentials for review.
                    Once approved, you can publish KES starting prices, manage availability and respond to local requests.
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
