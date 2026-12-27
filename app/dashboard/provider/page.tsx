import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { ProviderDashboard, type ProviderBooking, type ProviderNotification, type ProviderReview } from './provider-dashboard';
import { logoutAction } from '../../auth-actions';
import { hasSupabasePublicConfig } from '@/lib/supabase/config';

import type { InboxThread } from '@/components/messaging/realtime-inbox';

export default async function ProviderPage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string; thread?: string }>;
}) {
  const resolvedParams = searchParams ? await searchParams : {};
  if (!hasSupabasePublicConfig()) {
    return (
      <main className="ds-container ds-section">
        <section className="ds-card ds-setup-card">
          <span className="ds-eyebrow">Workspace setup</span>
          <h1>Supabase setup needed</h1>
          <p className="ds-muted">
            Add your Supabase project URL and anon key to <code>.env.local</code>, then apply the migrations in{' '}
            <code>supabase/migrations</code>.
          </p>
          <div>
            <Link className="ds-btn ds-btn-primary" href="/">
              Back to home
            </Link>
          </div>
        </section>
      </main>
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: account } = await supabase.from('profiles').select('role, full_name, phone').eq('id', user.id).maybeSingle();
  if (account?.role !== 'provider') redirect('/dashboard/customer');

  let providerData: Record<string, unknown> | null = null;
  const enhancedProvider = await supabase
    .from('provider_profiles')
    .select('profile_id, business_name, category_id, location, bio, years_experience, verified, paused, headline, skills')
    .eq('profile_id', user.id)
    .maybeSingle();

  if (enhancedProvider.error) {
    const baseProvider = await supabase
      .from('provider_profiles')
      .select('profile_id, business_name, category_id, location, bio, years_experience, verified, paused')
      .eq('profile_id', user.id)
      .maybeSingle();
    providerData = (baseProvider.data as unknown as Record<string, unknown>) || null;
  } else {
    providerData = (enhancedProvider.data as unknown as Record<string, unknown>) || null;
  }

  if (!providerData) {
    return (
      <main className="ds-container ds-section">
        <section className="ds-card ds-setup-card">
          <h1>Business profile unavailable</h1>
          <p className="ds-muted">
            The provider profile could not be loaded. Apply the foundation migration and sign in again.
          </p>
          <form action={logoutAction}>
            <button className="ds-btn ds-btn-secondary" type="submit">
              Log out
            </button>
          </form>
        </section>
      </main>
    );
  }

  const [
    categoriesResult,
    servicesResult,
    portfolioResult,
    availabilityResult,
    bookingsResult,
    notificationsResult,
    serviceCenterResult,
  ] = await Promise.all([
    supabase.from('categories').select('id, name').eq('active', true).order('sort_order'),
    supabase
      .from('services')
      .select('id, name, description, starting_price, currency, active')
      .eq('provider_id', user.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('portfolio_items')
      .select('id, storage_path, caption')
      .eq('provider_id', user.id)
      .order('sort_order')
      .order('created_at'),
    supabase
      .from('availability')
      .select('weekday, is_open, start_time, end_time')
      .eq('provider_id', user.id)
      .order('weekday'),
    supabase
      .from('bookings')
      .select(
        'id, customer_id, customer_display_name, request_kind, description, location, preferred_at, proposed_at, status, created_at, services(name), messages(id, sender_id, recipient_id, body, read_at, created_at), quotations(id, amount, currency, message, status)',
      )
      .eq('provider_id', user.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('notifications')
      .select('id, body, read_at, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(20),
    supabase.from('provider_service_centers').select('latitude, longitude').eq('provider_id', user.id).maybeSingle(),
  ]);

  const categoryId = typeof providerData.category_id === 'string' ? providerData.category_id : null;
  const categoryReview = categoryId
    ? await supabase
        .from('category_compliance')
        .select('state, required_verification_kinds')
        .eq('category_id', categoryId)
        .maybeSingle()
    : { data: null, error: null };

  let reviews: ProviderReview[] = [];
  let blockedPeerIds: string[] = [];
  let threads: InboxThread[] = [];
  const revisionsByBooking = new Map<
    string,
    Array<{ id: string; revision_number: number; amount: number | string; currency: string; message: string; status: string; created_at: string }>
  >();

  try {
    const [reviewsRes, blocksRes, convRes, revRes] = await Promise.all([
      supabase
        .from('reviews')
        .select('id, rating, comment, created_at')
        .eq('provider_id', user.id)
        .order('created_at', { ascending: false }),
      supabase.from('user_blocks').select('blocked_id').eq('blocker_id', user.id),
      supabase
        .from('conversations')
        .select(
          'id, customer_id, booking_id, last_message_at, profiles!conversations_customer_id_fkey(full_name), bookings(id, status, location, preferred_at, customer_display_name, services(name)), messages(id, conversation_id, booking_id, sender_id, recipient_id, body, message_kind, attachment_path, read_at, created_at)',
        )
        .eq('provider_id', user.id)
        .order('last_message_at', { ascending: false }),
      supabase
        .from('quotation_revisions')
        .select('id, booking_id, revision_number, amount, currency, message, status, created_at')
        .eq('provider_id', user.id)
        .order('created_at', { ascending: false }),
    ]);
    if (!reviewsRes.error && reviewsRes.data) {
      reviews = reviewsRes.data as ProviderReview[];
    }
    if (!blocksRes.error && blocksRes.data) {
      blockedPeerIds = blocksRes.data.map((row) => row.blocked_id);
    }
    if (!revRes.error && revRes.data) {
      for (const rev of revRes.data) {
        const list = revisionsByBooking.get(rev.booking_id) || [];
        list.push(rev);
        revisionsByBooking.set(rev.booking_id, list);
      }
    }
    if (!convRes.error && convRes.data) {
      threads = (convRes.data as unknown as Array<Record<string, unknown>>).map((c) => {
        const cust = Array.isArray(c.profiles) ? c.profiles[0] : c.profiles;
        const b = Array.isArray(c.bookings) ? c.bookings[0] : c.bookings;
        const svc = b && typeof b === 'object' && 'services' in b ? (Array.isArray(b.services) ? b.services[0] : b.services) : null;
        const custName =
          (b && typeof b === 'object' && 'customer_display_name' in b && b.customer_display_name
            ? String(b.customer_display_name)
            : '') ||
          (cust && typeof cust === 'object' && 'full_name' in cust && cust.full_name ? String(cust.full_name) : '') ||
          'Customer';
        return {
          id: String(c.id),
          bookingId: typeof c.booking_id === 'string' ? c.booking_id : null,
          peerId: String(c.customer_id),
          peerName: custName,
          subtitle:
            svc && typeof svc === 'object' && 'name' in svc
              ? `${String(svc.name)} · ${String((b as Record<string, unknown>).location || '')}`
              : 'Direct customer inquiry',
          statusLabel:
            b && typeof b === 'object' && 'status' in b ? String(b.status).replaceAll('_', ' ') : undefined,
          lastMessageAt: String(c.last_message_at || ''),
          messages: Array.isArray(c.messages) ? c.messages : [],
        };
      });
    }
  } catch {
    reviews = [];
  }

  const bookingsWithRevisions = ((bookingsResult.data || []) as unknown as ProviderBooking[]).map((b) => ({
    ...b,
    quotationRevisions: revisionsByBooking.get(b.id) || [],
  }));

  if (threads.length === 0 && bookingsWithRevisions.length > 0) {
    threads = bookingsWithRevisions.map((b) => {
      const svc = Array.isArray(b.services) ? b.services[0] : b.services;
      return {
        id: b.id,
        bookingId: b.id,
        peerId: b.customer_id,
        peerName: b.customer_display_name || 'Customer',
        subtitle: `${svc?.name || 'Service request'} · ${b.location}`,
        statusLabel: b.status.replaceAll('_', ' '),
        lastMessageAt: b.created_at,
        messages: b.messages || [],
      };
    });
  }

  return (
    <ProviderDashboard
      accountName={account?.full_name || user.email || 'Provider'}
      profile={{
        profile_id: String(providerData.profile_id),
        business_name: String(providerData.business_name || ''),
        category_id: categoryId,
        location: String(providerData.location || ''),
        bio: String(providerData.bio || ''),
        years_experience: Number(providerData.years_experience || 0),
        verified: Boolean(providerData.verified),
        paused: Boolean(providerData.paused),
        headline: typeof providerData.headline === 'string' ? providerData.headline : '',
        skills: Array.isArray(providerData.skills) ? (providerData.skills as string[]) : [],
      }}
      serviceCenter={serviceCenterResult.data || null}
      categories={categoriesResult.data || []}
      services={servicesResult.data || []}
      categoryError={Boolean(categoriesResult.error)}
      categoryReviewState={categoryReview.data?.state || 'unreviewed'}
      requiredVerificationKinds={categoryReview.data?.required_verification_kinds || []}
      databaseError={Boolean(servicesResult.error)}
      portfolio={portfolioResult.data || []}
      portfolioError={Boolean(portfolioResult.error)}
      availability={availabilityResult.data || []}
      availabilityError={Boolean(availabilityResult.error)}
      bookings={bookingsWithRevisions}
      bookingsError={Boolean(bookingsResult.error)}
      notifications={(notificationsResult.data || []) as ProviderNotification[]}
      reviews={reviews}
      threads={threads}
      blockedPeerIds={blockedPeerIds}
      initialTab={resolvedParams.tab}
      initialThreadId={resolvedParams.thread}
    />
  );
}
