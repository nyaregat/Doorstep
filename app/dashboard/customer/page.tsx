import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import {
  CustomerDashboard,
  type CustomerBooking,
  type CustomerNotification,
  type CustomerReview,
  type SavedProviderItem,
} from './customer-dashboard';
import { hasSupabasePublicConfig } from '@/lib/supabase/config';

import type { InboxThread } from '@/components/messaging/realtime-inbox';

export default async function CustomerDashboardPage({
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

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, full_name, phone')
    .eq('id', user.id)
    .maybeSingle();

  if (profile?.role === 'provider') redirect('/dashboard/provider');

  const [bookingResult, notificationsResult] = await Promise.all([
    supabase
      .from('bookings')
      .select(
        'id, provider_id, request_kind, description, location, preferred_at, proposed_at, proposed_timezone, status, created_at, services(name), provider_profiles(business_name), messages(id, sender_id, recipient_id, body, read_at, created_at), quotations(id, amount, currency, message, status)',
      )
      .eq('customer_id', user.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('notifications')
      .select('id, kind, body, read_at, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(20),
  ]);

  let savedProviders: SavedProviderItem[] = [];
  let reviews: CustomerReview[] = [];
  let blockedPeerIds: string[] = [];
  let threads: InboxThread[] = [];
  const revisionsByBooking = new Map<
    string,
    Array<{ id: string; revision_number: number; amount: number | string; currency: string; message: string; status: string; created_at: string }>
  >();

  try {
    const [savedRes, reviewsRes, blocksRes, convRes, revRes] = await Promise.all([
      supabase
        .from('saved_providers')
        .select('provider_id, created_at, provider_profiles(business_name, location, verified, categories(name))')
        .eq('customer_id', user.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('reviews')
        .select('id, booking_id, provider_id, rating, comment, created_at, provider_profiles(business_name)')
        .eq('customer_id', user.id)
        .order('created_at', { ascending: false }),
      supabase.from('user_blocks').select('blocked_id').eq('blocker_id', user.id),
      supabase
        .from('conversations')
        .select(
          'id, provider_id, booking_id, last_message_at, provider_profiles(business_name), bookings(id, status, location, preferred_at, services(name)), messages(id, conversation_id, booking_id, sender_id, recipient_id, body, message_kind, attachment_path, read_at, created_at)',
        )
        .eq('customer_id', user.id)
        .order('last_message_at', { ascending: false }),
      supabase
        .from('quotation_revisions')
        .select('id, booking_id, revision_number, amount, currency, message, status, created_at')
        .eq('customer_id', user.id)
        .order('created_at', { ascending: false }),
    ]);
    if (!savedRes.error && savedRes.data) {
      savedProviders = savedRes.data as unknown as SavedProviderItem[];
    }
    if (!reviewsRes.error && reviewsRes.data) {
      reviews = reviewsRes.data as unknown as CustomerReview[];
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
        const pro = Array.isArray(c.provider_profiles) ? c.provider_profiles[0] : c.provider_profiles;
        const b = Array.isArray(c.bookings) ? c.bookings[0] : c.bookings;
        const svc = b && typeof b === 'object' && 'services' in b ? (Array.isArray(b.services) ? b.services[0] : b.services) : null;
        return {
          id: String(c.id),
          bookingId: typeof c.booking_id === 'string' ? c.booking_id : null,
          peerId: String(c.provider_id),
          peerName: (pro && typeof pro === 'object' && 'business_name' in pro ? String(pro.business_name) : '') || 'Provider',
          subtitle:
            svc && typeof svc === 'object' && 'name' in svc
              ? `${String(svc.name)} · ${String((b as Record<string, unknown>).location || '')}`
              : 'Direct inquiry',
          statusLabel:
            b && typeof b === 'object' && 'status' in b ? String(b.status).replaceAll('_', ' ') : undefined,
          lastMessageAt: String(c.last_message_at || ''),
          messages: Array.isArray(c.messages) ? c.messages : [],
        };
      });
    }
  } catch {
    // Optional tables remain safe when migration hasn't run yet.
  }

  const bookingsWithRevisions = ((bookingResult.data || []) as unknown as CustomerBooking[]).map((b) => ({
    ...b,
    quotationRevisions: revisionsByBooking.get(b.id) || [],
  }));

  if (threads.length === 0 && bookingsWithRevisions.length > 0) {
    threads = bookingsWithRevisions.map((b) => {
      const pro = Array.isArray(b.provider_profiles) ? b.provider_profiles[0] : b.provider_profiles;
      const svc = Array.isArray(b.services) ? b.services[0] : b.services;
      return {
        id: b.id,
        bookingId: b.id,
        peerId: b.provider_id,
        peerName: pro?.business_name || 'Provider',
        subtitle: `${svc?.name || 'Service request'} · ${b.location}`,
        statusLabel: b.status.replaceAll('_', ' '),
        lastMessageAt: b.created_at,
        messages: b.messages || [],
      };
    });
  }

  return (
    <CustomerDashboard
      userId={user.id}
      email={user.email || ''}
      fullName={profile?.full_name || ''}
      phone={profile?.phone || ''}
      bookings={bookingsWithRevisions}
      bookingError={Boolean(bookingResult.error)}
      notifications={(notificationsResult.data || []) as CustomerNotification[]}
      notificationError={Boolean(notificationsResult.error)}
      savedProviders={savedProviders}
      reviews={reviews}
      threads={threads}
      blockedPeerIds={blockedPeerIds}
      initialTab={resolvedParams.tab}
      initialThreadId={resolvedParams.thread}
    />
  );
}
