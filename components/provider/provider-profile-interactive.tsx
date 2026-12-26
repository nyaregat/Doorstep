'use client';

import { useState, type ReactNode } from 'react';
import { ServiceCard } from '@/components/cards/service-card';
import { RequestServiceForm } from '@/app/providers/[id]/request-service-form';

export type ProfileServiceItem = {
  id: string;
  name: string;
  description?: string;
  starting_price: number | string;
  currency: string;
};

export function ProviderProfileInteractive({
  category,
  location,
  services,
  mainBeforeBooking,
  asideAboveBooking,
  asideBelowBooking,
}: {
  category: string;
  location: string;
  services: ProfileServiceItem[];
  mainBeforeBooking?: ReactNode;
  asideAboveBooking?: ReactNode;
  asideBelowBooking?: ReactNode;
}) {
  const [selectedId, setSelectedId] = useState(services[0]?.id || '');

  function selectService(item: ProfileServiceItem) {
    setSelectedId(item.id);
    const form = document.getElementById('request-form');
    if (form) {
      form.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  return (
    <div className="ds-profile-layout">
      <div className="ds-profile-main">
        {mainBeforeBooking}

        <section className="ds-card ds-profile-block">
          <div>
            <h2>Services &amp; starting prices</h2>
            <p className="ds-muted" style={{ fontSize: '0.9rem', marginTop: 4 }}>
              Select a service below to pre-fill your booking or quotation request.
            </p>
          </div>

          {services.length > 0 ? (
            <div style={{ display: 'grid', gap: 12 }}>
              {services.map((service) => (
                <ServiceCard
                  key={service.id}
                  name={service.name}
                  description={service.description}
                  price={service.starting_price}
                  currency={service.currency}
                  category={category}
                  location={location}
                  selected={selectedId === service.id}
                  onSelect={() => selectService(service)}
                />
              ))}
            </div>
          ) : (
            <p className="ds-muted">No published services at the moment.</p>
          )}
        </section>

        {asideBelowBooking}
      </div>

      <aside className="ds-profile-aside">
        {asideAboveBooking}

        <section className="ds-card-elevated ds-profile-block">
          <div>
            <h2>Request this professional</h2>
            <p className="ds-muted" style={{ fontSize: '0.88rem', marginTop: 4 }}>
              Book a preferred slot or request a written KES quotation.
            </p>
          </div>
          <RequestServiceForm services={services} selectedServiceId={selectedId} />
        </section>
      </aside>
    </div>
  );
}
