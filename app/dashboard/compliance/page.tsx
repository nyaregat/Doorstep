import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';
import {
  ComplianceDashboardClient,
  type AuditEventRow,
  type ComplianceCategoryRow,
  type PrivacyRequestRow,
  type TrustReportRow,
  type VerificationReviewHistory,
  type WorkerVerificationRow,
} from './compliance-dashboard';

export const metadata: Metadata = { title: 'Compliance Review | Doorstep' };

export default async function ComplianceDashboard({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  let supabase;
  let user;
  try {
    supabase = await createClient();
    const auth = await supabase.auth.getUser();
    user = auth.data.user;
  } catch {
    redirect('/login');
  }
  if (!user) redirect('/login');
  const access = await supabase.rpc('is_compliance_admin');
  if (access.error || !access.data) redirect('/dashboard');

  const [categoryResult, verificationResult, verificationReviewResult, privacyResult, reportResult, auditResult, overviewResult, providerQueue] =
    await Promise.all([
      supabase
        .from('category_compliance')
        .select('category_id,state,required_verification_kinds,review_reference,categories(name)')
        .order('category_id'),
      supabase
        .from('worker_verifications')
        .select(
          'id,provider_id,kind,issuing_authority,credential_name,credential_number,scope,expires_on,evidence_path,status,created_at',
        )
        .order('created_at'),
      supabase
        .from('worker_verification_reviews')
        .select('verification_id,reviewer_id,decision,internal_note,created_at')
        .order('created_at', { ascending: false }),
      supabase
        .from('privacy_requests')
        .select('id,subject_id,request_kind,details,status,created_at')
        .order('created_at'),
      supabase
        .from('trust_reports')
        .select('id,reporter_id,booking_id,report_kind,description,status,created_at')
        .order('created_at'),
      supabase
        .from('compliance_audit_events')
        .select('id,actor_id,event_kind,record_id,from_state,to_state,created_at')
        .order('created_at', { ascending: false })
        .limit(25),
      supabase.rpc('get_admin_overview'),
      supabase.rpc('get_provider_review_queue'),
    ]);

  const verificationRows = (verificationResult.data || []) as WorkerVerificationRow[];
  const evidenceLinks: Record<string, string> = {};
  for (const item of verificationRows) {
    if (!item.evidence_path) continue;
    const audit = await supabase.rpc('record_verification_document_access', { p_verification_id: item.id });
    if (audit.error) continue;
    const { data } = await supabase.storage
      .from('doorstep-verification-evidence')
      .createSignedUrl(item.evidence_path, 60);
    if (data?.signedUrl) evidenceLinks[item.id] = data.signedUrl;
  }
  const messages = await searchParams;

  let paymentSettings: {
    payments_enabled: boolean;
    preferred_method: string;
    gateway_provider: string;
    commission_bps: number;
    payout_hold_hours: number;
  } | null = null;
  let paymentIntents: Array<{ id: string; booking_id: string; gross_amount: number | string; commission_amount: number | string; provider_net_amount: number | string; currency: string; payment_method: string; status: string; created_at: string }> = [];
  let providerPayouts: Array<{ id: string; booking_id: string; amount: number | string; currency: string; status: string; created_at: string }> = [];
  let paymentRefunds: Array<{ id: string; booking_id: string; amount: number | string; reason: string; status: string; created_at: string }> = [];
  let paymentDisputes: Array<{ id: string; booking_id: string; reason: string; status: string; created_at: string }> = [];
  let paymentEvents: Array<{ id: string; event_type: string; gateway_event_id: string | null; created_at: string }> = [];

  try {
    const [settingsRes, intentsRes, payoutsRes, refundsRes, disputesRes, eventsRes] = await Promise.all([
      supabase.from('payment_settings').select('payments_enabled, preferred_method, gateway_provider, commission_bps, payout_hold_hours').eq('id', true).maybeSingle(),
      supabase.from('payment_intents').select('id, booking_id, gross_amount, commission_amount, provider_net_amount, currency, payment_method, status, created_at').order('created_at', { ascending: false }).limit(25),
      supabase.from('provider_payouts').select('id, booking_id, amount, currency, status, created_at').order('created_at', { ascending: false }).limit(25),
      supabase.from('payment_refunds').select('id, booking_id, amount, reason, status, created_at').order('created_at', { ascending: false }).limit(25),
      supabase.from('payment_disputes').select('id, booking_id, reason, status, created_at').order('created_at', { ascending: false }).limit(25),
      supabase.from('payment_events').select('id, event_type, gateway_event_id, created_at').order('created_at', { ascending: false }).limit(25),
    ]);
    if (!settingsRes.error && settingsRes.data) paymentSettings = settingsRes.data;
    if (!intentsRes.error && intentsRes.data) paymentIntents = intentsRes.data;
    if (!payoutsRes.error && payoutsRes.data) providerPayouts = payoutsRes.data;
    if (!refundsRes.error && refundsRes.data) paymentRefunds = refundsRes.data;
    if (!disputesRes.error && disputesRes.data) paymentDisputes = disputesRes.data;
    if (!eventsRes.error && eventsRes.data) paymentEvents = eventsRes.data;
  } catch {
    // Payment architecture tables remain optional until migration is applied.
  }

  return (
    <ComplianceDashboardClient
      adminEmail={user.email || 'Compliance Staff'}
      hasError={Object.values(messages).includes('error')}
      hasSaved={Object.values(messages).includes('saved')}
      categories={(categoryResult.data || []) as unknown as ComplianceCategoryRow[]}
      categoryError={Boolean(categoryResult.error)}
      verifications={verificationRows}
      reviews={(verificationReviewResult.data || []) as VerificationReviewHistory[]}
      reviewHistoryError={Boolean(verificationReviewResult.error)}
      evidenceLinks={evidenceLinks}
      providerQueue={(providerQueue.data || []) as Array<{ provider_id: string; business_name: string; category_name: string | null; status: string; eligible_credentials: boolean }>}
      providerQueueError={Boolean(providerQueue.error)}
      privacyRequests={(privacyResult.data || []) as PrivacyRequestRow[]}
      trustReports={(reportResult.data || []) as TrustReportRow[]}
      auditEvents={(auditResult.data || []) as AuditEventRow[]}
      paymentSettings={paymentSettings}
      paymentIntents={paymentIntents}
      providerPayouts={providerPayouts}
      paymentRefunds={paymentRefunds}
      paymentDisputes={paymentDisputes}
      paymentEvents={paymentEvents}
      overview={
        !overviewResult.error && overviewResult.data
          ? (overviewResult.data as {
              customers: number;
              providers: number;
              provider_profiles: number;
              pending_provider_profiles: number;
              approved_provider_profiles: number;
              total_bookings: number;
              active_bookings: number;
              completed_bookings: number;
              cancelled_bookings: number;
              open_reports: number;
            })
          : null
      }
    />
  );
}
