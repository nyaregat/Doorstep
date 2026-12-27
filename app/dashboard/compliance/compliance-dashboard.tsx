'use client';

import { useState } from 'react';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  reviewCategoryAction,
  reviewProviderAction,
  reviewPrivacyRequestAction,
  reviewTrustReportAction,
  reviewVerificationAction,
  updatePaymentSettingsAction,
} from './actions';
import { formatKenyanDateTime } from '@/lib/kenya';
import { unwrapRelation, type EmbeddedRelation } from '@/lib/supabase/relations';
import { DashboardShell, type DashboardNavItem } from '@/components/dashboard/dashboard-shell';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';

export type ComplianceCategoryRow = {
  category_id: string;
  state: string;
  required_verification_kinds: string[];
  review_reference: string | null;
  categories: EmbeddedRelation<{ name: string }>;
};

export type WorkerVerificationRow = {
  id: string;
  provider_id: string;
  kind: string;
  issuing_authority: string;
  credential_name: string;
  credential_number: string | null;
  scope: string;
  expires_on: string | null;
  evidence_path: string | null;
  status: string;
  created_at: string;
};

export type VerificationReviewHistory = {
  verification_id: string;
  reviewer_id: string;
  decision: string;
  internal_note: string | null;
  created_at: string;
};

export type PrivacyRequestRow = {
  id: string;
  subject_id: string;
  request_kind: string;
  details: string;
  status: string;
  created_at: string;
};

export type TrustReportRow = {
  id: string;
  reporter_id: string;
  booking_id: string | null;
  report_kind: string;
  description: string;
  status: string;
  created_at: string;
};

export type AuditEventRow = {
  id: number;
  actor_id: string | null;
  event_kind: string;
  record_id: string;
  from_state: string | null;
  to_state: string | null;
  created_at: string;
};

export type AdminOverview = {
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
};

export function ComplianceDashboardClient({
  adminEmail,
  hasError,
  hasSaved,
  categories,
  categoryError,
  verifications,
  reviews,
  reviewHistoryError,
  evidenceLinks,
  privacyRequests,
  trustReports,
  auditEvents,
  overview,
  providerQueue,
  providerQueueError,
  paymentSettings,
  paymentIntents,
  providerPayouts,
  paymentRefunds,
  paymentDisputes,
  paymentEvents,
}: {
  adminEmail: string;
  hasError: boolean;
  hasSaved: boolean;
  categories: ComplianceCategoryRow[];
  categoryError: boolean;
  verifications: WorkerVerificationRow[];
  reviews: VerificationReviewHistory[];
  reviewHistoryError: boolean;
  evidenceLinks: Record<string, string>;
  privacyRequests: PrivacyRequestRow[];
  trustReports: TrustReportRow[];
  auditEvents: AuditEventRow[];
  overview: AdminOverview | null;
  providerQueue: Array<{ provider_id: string; business_name: string; category_name: string | null; status: string; eligible_credentials: boolean }>;
  providerQueueError: boolean;
  paymentSettings: {
    payments_enabled: boolean;
    preferred_method: string;
    gateway_provider: string;
    commission_bps: number;
    payout_hold_hours: number;
  } | null;
  paymentIntents: Array<{ id: string; booking_id: string; gross_amount: number | string; commission_amount: number | string; provider_net_amount: number | string; currency: string; payment_method: string; status: string; created_at: string }>;
  providerPayouts: Array<{ id: string; booking_id: string; amount: number | string; currency: string; status: string; created_at: string }>;
  paymentRefunds: Array<{ id: string; booking_id: string; amount: number | string; reason: string; status: string; created_at: string }>;
  paymentDisputes: Array<{ id: string; booking_id: string; reason: string; status: string; created_at: string }>;
  paymentEvents: Array<{ id: string; event_type: string; gateway_event_id: string | null; created_at: string }>;
}) {
  const [activeTab, setActiveTab] = useState('overview');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const approvedCategoriesCount = categories.filter((c) => c.state === 'approved').length;
  const pendingVerifications = verifications.filter((v) => v.status === 'pending').length;
  const openPrivacy = privacyRequests.filter((p) => ['received', 'in_review', 'needs_information'].includes(p.status)).length;
  const openReports = trustReports.filter((r) => ['received', 'in_review'].includes(r.status)).length;

  const navItems: DashboardNavItem[] = [
    { id: 'overview', label: 'Overview & Audit', icon: 'overview' },
    { id: 'providers', label: 'Provider approvals', icon: 'verifications' },
    { id: 'categories', label: 'Category Gates', icon: 'shield', badge: approvedCategoriesCount },
    { id: 'verifications', label: 'Credential Queue', icon: 'verifications', badge: pendingVerifications },
    { id: 'privacy', label: 'Privacy Requests', icon: 'privacy', badge: openPrivacy },
    { id: 'reports', label: 'Safety Reports', icon: 'reports', badge: openReports },
    { id: 'payments', label: 'Payments & Ledger', icon: 'analytics', badge: paymentDisputes.filter((d) => d.status === 'open').length },
  ];

  const filteredCategories = categories.filter(
    (c) => categoryFilter === 'all' || c.state === categoryFilter,
  );

  return (
    <DashboardShell
      roleLabel="Restricted Staff Console"
      userTitle="Compliance & Moderation"
      userSubtitle={adminEmail}
      items={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      headerActions={
        <header className="ds-dash-header">
          <div>
            <span className="ds-eyebrow">
              <ShieldCheck size={14} aria-hidden="true" />
              Authorised Compliance Staff Only
            </span>
            <h1>Compliance &amp; trust review</h1>
            <p className="ds-muted" style={{ marginTop: 6 }}>
              Category launch controls, credential verification reviews, privacy subject requests, and safety incident
              triage.
            </p>
          </div>
        </header>
      }
    >
      {hasError && (
        <div className="ds-alert ds-alert-error" role="alert">
          <span>
            A change could not be saved. Confirm the compliance migration is applied, required fields are filled, and
            your compliance admin role is active.
          </span>
        </div>
      )}
      {hasSaved && (
        <div className="ds-alert ds-alert-success" role="status">
          <span>Compliance status saved and logged in the audit trail.</span>
        </div>
      )}

      {activeTab === 'overview' && (
        <>
          <section className="ds-kpi-grid" aria-label="Compliance summary">
            <div className="ds-card ds-kpi-card">
              <div className="ds-kpi-top">
                <span>Approved Categories</span>
              </div>
              <strong className="ds-kpi-val tabular-nums">
                {approvedCategoriesCount}/{categories.length}
              </strong>
              <span className="ds-kpi-sub">Pilot launch enabled</span>
            </div>

            <div className="ds-card ds-kpi-card">
              <div className="ds-kpi-top">
                <span>Pending Credentials</span>
              </div>
              <strong className="ds-kpi-val tabular-nums">{pendingVerifications}</strong>
              <span className="ds-kpi-sub">{verifications.length} total submissions</span>
            </div>

            <div className="ds-card ds-kpi-card">
              <div className="ds-kpi-top">
                <span>Open Privacy Requests</span>
              </div>
              <strong className="ds-kpi-val tabular-nums">{openPrivacy}</strong>
              <span className="ds-kpi-sub">{privacyRequests.length} total requests</span>
            </div>

            <div className="ds-card ds-kpi-card">
              <div className="ds-kpi-top">
                <span>Open Safety Reports</span>
              </div>
              <strong className="ds-kpi-val tabular-nums">{openReports}</strong>
              <span className="ds-kpi-sub">{trustReports.length} total reports</span>
            </div>

            {overview && (
              <>
                <div className="ds-card ds-kpi-card">
                  <div className="ds-kpi-top"><span>Registered Customers</span></div>
                  <strong className="ds-kpi-val tabular-nums">{overview.customers}</strong>
                  <span className="ds-kpi-sub">Customer profiles</span>
                </div>
                <div className="ds-card ds-kpi-card">
                  <div className="ds-kpi-top"><span>Registered Providers</span></div>
                  <strong className="ds-kpi-val tabular-nums">{overview.providers}</strong>
                  <span className="ds-kpi-sub">{overview.approved_provider_profiles} approved profiles</span>
                </div>
                <div className="ds-card ds-kpi-card">
                  <div className="ds-kpi-top"><span>Provider Review Queue</span></div>
                  <strong className="ds-kpi-val tabular-nums">{overview.pending_provider_profiles}</strong>
                  <span className="ds-kpi-sub">{overview.provider_profiles} total provider profiles</span>
                </div>
                <div className="ds-card ds-kpi-card">
                  <div className="ds-kpi-top"><span>Total Bookings</span></div>
                  <strong className="ds-kpi-val tabular-nums">{overview.total_bookings}</strong>
                  <span className="ds-kpi-sub">{overview.active_bookings} active requests</span>
                </div>
                <div className="ds-card ds-kpi-card">
                  <div className="ds-kpi-top"><span>Completed Jobs</span></div>
                  <strong className="ds-kpi-val tabular-nums">{overview.completed_bookings}</strong>
                  <span className="ds-kpi-sub">{overview.cancelled_bookings} cancelled</span>
                </div>
                <div className="ds-card ds-kpi-card">
                  <div className="ds-kpi-top"><span>Open Trust Cases</span></div>
                  <strong className="ds-kpi-val tabular-nums">{overview.open_reports}</strong>
                  <span className="ds-kpi-sub">Safety reports requiring review</span>
                </div>
              </>
            )}
          </section>

          {!overview && (
            <p className="ds-alert ds-alert-error" role="alert">
              Marketplace totals are unavailable. Check that the admin overview migration has been applied.
            </p>
          )}

          <section className="ds-card ds-panel">
            <div>
              <h2>Recent compliance audit trail</h2>
              <p className="ds-muted" style={{ fontSize: '0.88rem', marginTop: 4 }}>
                Immutable state transitions and private evidence views recorded by Postgres triggers and RPCs.
              </p>
            </div>
            {auditEvents.length > 0 ? (
              <div className="ds-table-wrap">
                <table className="ds-table">
                  <thead>
                    <tr>
                      <th>Event</th>
                      <th>Transition</th>
                      <th>Record ID</th>
                      <th>Timestamp (EAT)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditEvents.map((ev) => (
                      <tr key={ev.id}>
                        <td>{ev.event_kind.replaceAll('_', ' ')}</td>
                        <td>
                          {ev.from_state ? `${ev.from_state} → ` : ''}
                          <strong>{ev.to_state || 'logged'}</strong>
                        </td>
                        <td className="tabular-nums">{ev.record_id.slice(0, 8)}…</td>
                        <td>{formatKenyanDateTime(ev.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="ds-muted">No compliance audit events logged yet.</p>
            )}
          </section>
        </>
      )}

      {activeTab === 'providers' && (
        <section className="ds-request-list" aria-label="Provider approvals">
          <h2>Provider approvals</h2>
          <p className="ds-muted">Review each provider after the category and required credentials have been checked.</p>
          {providerQueueError && <p role="alert" className="ds-alert ds-alert-error">The provider queue is unavailable. Check the latest migration.</p>}
          {!providerQueueError && providerQueue.length === 0 && <EmptyState title="No provider applications" description="Registered providers will appear here for review." />}
          {providerQueue.map((provider) => (
            <article className="ds-card ds-request-card" key={provider.provider_id}>
              <h3>{provider.business_name}</h3>
              <p className="ds-muted">{provider.category_name || 'No category'} · {provider.status.replaceAll('_', ' ')} · {provider.eligible_credentials ? 'Category requirements met' : 'Category requirements incomplete'}</p>
              <form action={reviewProviderAction} className="ds-actions-row">
                <input type="hidden" name="provider_id" value={provider.provider_id} />
                <label className="ds-field">Decision
                  <select className="ds-select" name="status" defaultValue="under_review">
                    <option value="under_review">Under review</option>
                    <option value="approved" disabled={!provider.eligible_credentials}>Approve</option>
                    <option value="rejected">Reject</option>
                    <option value="suspended">Suspend</option>
                  </select>
                </label>
                <button className="ds-btn ds-btn-primary" type="submit">Record decision</button>
              </form>
            </article>
          ))}
        </section>
      )}

      {activeTab === 'categories' && (
        <section style={{ display: 'grid', gap: 16 }}>
          <div className="ds-panel-head">
            <div>
              <h2>Service category launch gates</h2>
              <p className="ds-muted" style={{ fontSize: '0.9rem' }}>
                All categories start pending. Record a counsel or regulator reference before approving or blocking.
              </p>
            </div>
            <div className="ds-tabs" role="tablist" aria-label="Filter categories by state">
              {[
                ['all', 'All'],
                ['pending', 'Pending'],
                ['approved', 'Approved'],
                ['blocked', 'Blocked'],
              ].map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={categoryFilter === key}
                  className="ds-tab-btn"
                  onClick={() => setCategoryFilter(key)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {categoryError && (
            <div className="ds-alert ds-alert-error">
              <span>Compliance tables are unavailable. Apply the compliance migration.</span>
            </div>
          )}

          <div className="ds-request-list">
            {filteredCategories.map((row) => {
              const cat = unwrapRelation(row.categories);
              return (
                <article className="ds-card ds-request-card" key={row.category_id}>
                  <div className="ds-request-top">
                    <div>
                      <h3>{cat?.name || row.category_id}</h3>
                      <p className="ds-muted" style={{ fontSize: '0.86rem', marginTop: 4 }}>
                        Required checks: {(row.required_verification_kinds || []).join(', ') || 'none configured'}
                      </p>
                    </div>
                    <Badge
                      tone={
                        row.state === 'approved' ? 'success' : row.state === 'blocked' ? 'danger' : 'warning'
                      }
                    >
                      {row.state}
                    </Badge>
                  </div>

                  <form action={reviewCategoryAction} className="ds-form-grid">
                    <input type="hidden" name="category_id" value={row.category_id} />
                    <label className="ds-field">
                      Decision
                      <select className="ds-select" name="state" defaultValue={row.state}>
                        <option value="pending">Pending</option>
                        <option value="approved">Approved for pilot</option>
                        <option value="blocked">Blocked</option>
                      </select>
                    </label>
                    <label className="ds-field">
                      Required checks (comma-separated)
                      <input
                        className="ds-input"
                        name="required_verification_kinds"
                        defaultValue={(row.required_verification_kinds || []).join(',')}
                        placeholder="qualification, professional_licence, reference"
                      />
                    </label>
                    <label className="ds-field ds-span-2">
                      Counsel / regulator review reference (required to approve or block)
                      <input
                        className="ds-input"
                        name="review_reference"
                        maxLength={500}
                        defaultValue={row.review_reference || ''}
                      />
                    </label>
                    <div>
                      <button className="ds-btn ds-btn-primary ds-btn-sm" type="submit">
                        Save review
                      </button>
                    </div>
                  </form>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {activeTab === 'verifications' && (
        <section style={{ display: 'grid', gap: 16 }}>
          <div>
            <h2>Worker credential reviews</h2>
            <p className="ds-muted" style={{ fontSize: '0.9rem' }}>
              Evidence files use audited 60-second signed links. Internal notes stay staff-only.
            </p>
          </div>
          {reviewHistoryError && (
            <div className="ds-alert ds-alert-error">
              <span>Staff review history is unavailable. Apply the compliance security hardening migration.</span>
            </div>
          )}

          {verifications.length > 0 ? (
            <div className="ds-request-list">
              {verifications.map((item) => (
                <article className="ds-card ds-request-card" key={item.id}>
                  <div className="ds-request-top">
                    <div>
                      <Badge tone="navy">{item.kind.replaceAll('_', ' ')}</Badge>
                      <h3 style={{ marginTop: 8 }}>{item.credential_name || 'Credential'}</h3>
                      <p className="ds-muted" style={{ fontSize: '0.86rem' }}>
                        Provider {item.provider_id} · Authority: {item.issuing_authority || 'Not supplied'}
                      </p>
                    </div>
                    <Badge
                      tone={
                        item.status === 'approved'
                          ? 'success'
                          : item.status === 'rejected' || item.status === 'suspended'
                            ? 'danger'
                            : 'warning'
                      }
                    >
                      {item.status}
                    </Badge>
                  </div>

                  <p className="ds-muted" style={{ fontSize: '0.88rem' }}>
                    Scope: {item.scope || 'Not specified'} · Expiry: {item.expires_on || 'Not supplied'} · Ref ending:{' '}
                    {item.credential_number ? item.credential_number.slice(-4) : 'none'}
                  </p>

                  {evidenceLinks[item.id] && (
                    <div>
                      <a
                        className="ds-btn ds-btn-secondary ds-btn-sm"
                        href={evidenceLinks[item.id]}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Open private evidence (60s signed URL)
                      </a>
                    </div>
                  )}

                  {reviews
                    .filter((review) => review.verification_id === item.id)
                    .map((review, index) => (
                      <p className="ds-muted" key={`${review.verification_id}-${review.created_at}-${index}`} style={{ fontSize: '0.84rem' }}>
                        Prior staff review ({review.decision}): {review.internal_note || 'No internal note'}
                      </p>
                    ))}

                  <form action={reviewVerificationAction} className="ds-form-grid">
                    <input type="hidden" name="verification_id" value={item.id} />
                    <label className="ds-field">
                      Decision
                      <select
                        className="ds-select"
                        name="status"
                        defaultValue={item.status === 'pending' ? 'approved' : item.status}
                      >
                        <option value="approved">Approve evidence</option>
                        <option value="rejected">Reject evidence</option>
                        <option value="suspended">Suspend check</option>
                      </select>
                    </label>
                    <label className="ds-field">
                      Internal staff note
                      <input className="ds-input" name="reviewer_note" maxLength={1000} />
                    </label>
                    <label className="ds-field ds-span-2">
                      Message to provider
                      <input className="ds-input" name="provider_message" maxLength={1000} />
                    </label>
                    <div>
                      <button className="ds-btn ds-btn-primary ds-btn-sm" type="submit">
                        Record decision
                      </button>
                    </div>
                  </form>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState
              title="No credential submissions waiting"
              description="Submitted provider qualifications, licences, and references appear here for staff review."
            />
          )}
        </section>
      )}

      {activeTab === 'privacy' && (
        <section style={{ display: 'grid', gap: 16 }}>
          <div>
            <h2>Privacy subject requests</h2>
            <p className="ds-muted" style={{ fontSize: '0.9rem' }}>
              Verify identity proportionately and fulfill or decline requests under Kenya Data Protection Act procedures.
            </p>
          </div>
          {privacyRequests.length > 0 ? (
            <div className="ds-request-list">
              {privacyRequests.map((item) => (
                <article className="ds-card ds-request-card" key={item.id}>
                  <div className="ds-request-top">
                    <div>
                      <strong>{item.request_kind.replaceAll('_', ' ')}</strong>
                      <p className="ds-muted" style={{ fontSize: '0.84rem' }}>
                        Account {item.subject_id} · {formatKenyanDateTime(item.created_at)}
                      </p>
                    </div>
                    <Badge tone={item.status === 'fulfilled' ? 'success' : 'warning'}>{item.status}</Badge>
                  </div>
                  <p>{item.details || 'No additional details provided.'}</p>
                  <form action={reviewPrivacyRequestAction} className="ds-form-grid">
                    <input type="hidden" name="request_id" value={item.id} />
                    <label className="ds-field">
                      Status
                      <select className="ds-select" name="status" defaultValue={item.status}>
                        <option value="in_review">In review</option>
                        <option value="needs_information">Needs information</option>
                        <option value="fulfilled">Fulfilled</option>
                        <option value="declined">Declined</option>
                      </select>
                    </label>
                    <label className="ds-field">
                      Response note
                      <input className="ds-input" name="response_note" maxLength={1200} />
                    </label>
                    <div>
                      <button className="ds-btn ds-btn-primary ds-btn-sm" type="submit">
                        Update request
                      </button>
                    </div>
                  </form>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState title="No privacy requests" description="User data-subject requests will appear here." />
          )}
        </section>
      )}

      {activeTab === 'reports' && (
        <section style={{ display: 'grid', gap: 16 }}>
          <div>
            <h2>Safety &amp; service reports</h2>
            <p className="ds-muted" style={{ fontSize: '0.9rem' }}>
              Investigate reported safety, harassment, or service concerns promptly.
            </p>
          </div>
          {trustReports.length > 0 ? (
            <div className="ds-request-list">
              {trustReports.map((item) => (
                <article className="ds-card ds-request-card" key={item.id}>
                  <div className="ds-request-top">
                    <div>
                      <strong>{item.report_kind.replaceAll('_', ' ')}</strong>
                      <p className="ds-muted" style={{ fontSize: '0.84rem' }}>
                        Reporter {item.reporter_id}
                        {item.booking_id ? ` · Request ${item.booking_id}` : ''} · {formatKenyanDateTime(item.created_at)}
                      </p>
                    </div>
                    <Badge tone={item.status === 'resolved' || item.status === 'closed' ? 'success' : 'danger'}>
                      {item.status}
                    </Badge>
                  </div>
                  <p>{item.description}</p>
                  <form action={reviewTrustReportAction} className="ds-form-grid">
                    <input type="hidden" name="report_id" value={item.id} />
                    <label className="ds-field">
                      Status
                      <select className="ds-select" name="status" defaultValue={item.status}>
                        <option value="in_review">In review</option>
                        <option value="resolved">Resolved</option>
                        <option value="referred">Referred</option>
                        <option value="closed">Closed</option>
                      </select>
                    </label>
                    <label className="ds-field">
                      Response note
                      <input className="ds-input" name="response_note" maxLength={1200} />
                    </label>
                    <div>
                      <button className="ds-btn ds-btn-primary ds-btn-sm" type="submit">
                        Update report
                      </button>
                    </div>
                  </form>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<ShieldAlert size={22} />}
              title="No open safety reports"
              description="Submitted trust and safety reports will appear here."
            />
          )}
        </section>
      )}

      {activeTab === 'payments' && (
        <section style={{ display: 'grid', gap: 18 }}>
          <div className="ds-alert ds-alert-info" role="status">
            <span>
              <strong>Platform payments are inactive:</strong> Live M-Pesa collection and provider payouts remain
              disabled until a CBK-licensed payment partner is onboarded and Kenyan legal/tax sign-off is completed.
              Doorstep does not hold customer funds in unregulated escrow.
            </span>
          </div>

          <section className="ds-card ds-panel">
            <div>
              <h2>Payment &amp; commission configuration</h2>
              <p className="ds-muted" style={{ fontSize: '0.9rem' }}>
                Configure partner selection, preferred M-Pesa rail, commission basis points (100 bps = 1%), and payout
                hold window.
              </p>
            </div>
            {paymentSettings ? (
              <form action={updatePaymentSettingsAction} className="ds-form-grid">
                <label className="ds-field">
                  Preferred method
                  <select className="ds-select" name="preferred_method" defaultValue={paymentSettings.preferred_method}>
                    <option value="mpesa">M-Pesa (STK Push / C2B)</option>
                    <option value="card">Card</option>
                    <option value="bank_transfer">Bank transfer (PesaLink)</option>
                  </select>
                </label>
                <label className="ds-field">
                  Licensed payment partner
                  <select className="ds-select" name="gateway_provider" defaultValue={paymentSettings.gateway_provider}>
                    <option value="unselected">Unselected (pre-partner)</option>
                    <option value="paystack">Paystack Kenya</option>
                    <option value="flutterwave">Flutterwave</option>
                    <option value="intasend">IntaSend</option>
                    <option value="pesapal">Pesapal</option>
                    <option value="safaricom_daraja">Safaricom Daraja</option>
                  </select>
                </label>
                <label className="ds-field">
                  Platform commission (bps, 0–5000)
                  <input
                    className="ds-input"
                    name="commission_bps"
                    type="number"
                    min={0}
                    max={5000}
                    defaultValue={paymentSettings.commission_bps}
                    required
                  />
                </label>
                <label className="ds-field">
                  Completion payout hold (hours)
                  <input
                    className="ds-input"
                    name="payout_hold_hours"
                    type="number"
                    min={0}
                    max={720}
                    defaultValue={paymentSettings.payout_hold_hours}
                    required
                  />
                </label>
                <div>
                  <button className="ds-btn ds-btn-primary ds-btn-sm" type="submit">
                    Save payment settings
                  </button>
                </div>
              </form>
            ) : (
              <p className="ds-muted">Apply the latest payment architecture migration to configure settings.</p>
            )}
          </section>

          <section className="ds-kpi-grid" aria-label="Payment ledger summary">
            <div className="ds-card ds-kpi-card">
              <div className="ds-kpi-top"><span>Payment Intents</span></div>
              <strong className="ds-kpi-val tabular-nums">{paymentIntents.length}</strong>
              <span className="ds-kpi-sub">Linked to bookings</span>
            </div>
            <div className="ds-card ds-kpi-card">
              <div className="ds-kpi-top"><span>Provider Payouts</span></div>
              <strong className="ds-kpi-val tabular-nums">{providerPayouts.length}</strong>
              <span className="ds-kpi-sub">Tracked settlements</span>
            </div>
            <div className="ds-card ds-kpi-card">
              <div className="ds-kpi-top"><span>Refund Requests</span></div>
              <strong className="ds-kpi-val tabular-nums">{paymentRefunds.length}</strong>
              <span className="ds-kpi-sub">Pending or processed</span>
            </div>
            <div className="ds-card ds-kpi-card">
              <div className="ds-kpi-top"><span>Disputes</span></div>
              <strong className="ds-kpi-val tabular-nums">{paymentDisputes.length}</strong>
              <span className="ds-kpi-sub">Open &amp; resolved</span>
            </div>
          </section>

          <section className="ds-card ds-panel">
            <h2>Immutable transaction event ledger</h2>
            {paymentEvents.length > 0 ? (
              <div className="ds-request-list">
                {paymentEvents.map((ev) => (
                  <article className="ds-record-item" key={ev.id}>
                    <div>
                      <strong>{ev.event_type}</strong>
                      <p className="ds-muted" style={{ fontSize: '0.84rem' }}>
                        {ev.gateway_event_id ? `Event ${ev.gateway_event_id} · ` : ''}
                        {formatKenyanDateTime(ev.created_at)}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <p className="ds-muted">No payment events recorded while live collection is disabled.</p>
            )}
          </section>
        </section>
      )}
    </DashboardShell>
  );
}
