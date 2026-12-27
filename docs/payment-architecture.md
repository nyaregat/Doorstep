# Doorstep Kenya — Future Platform-Managed Payment Architecture

> **Current status:** Live payment collection is **disabled** (`PAYMENTS_ENABLED=false`). No real customer money, M-Pesa STK pushes, or payouts are processed in this release.

## 1. Intended Customer & Provider Flow

1. **Quotation & Booking Agreement:** Customer submits a service or quote request; provider sends a quotation; customer explicitly approves the quote (and any subsequent revisions).
2. **Checkout via Licensed Partner:** When enabled in a future release, customer pays Doorstep's licensed payment partner using **M-Pesa (STK Push / C2B)** as the primary method.
3. **Webhook Confirmation & Immutable Ledger:** The partner sends a signed server-side webhook to `/api/payments/webhook`, verified with HMAC-SHA256 (`verifyWebhookHmac`) and deduplicated via `payment_events.gateway_event_id`.
4. **Job Completion & Payout Eligibility:** Provider completes the job and completion conditions are satisfied; `provider_payouts` tracks progression from `pending_completion` → `eligible` → `scheduled` → `paid`.
5. **Commission & Settlement:** Platform commission is computed from `payment_settings.commission_bps` (configurable in the Compliance & Admin console, never hardcoded).

## 2. Kenyan Payment Partner Evaluation

- **Safaricom Daraja (M-Pesa STK Push / C2B + B2C):** Direct M-Pesa rail for collection and automated B2C payouts, but requires Doorstep to manage paybill/till settlement compliance and reconciliation directly.
- **Licensed Kenyan PSP Aggregators (e.g., Paystack Kenya, Flutterwave, IntaSend, Pesapal):** Operate under CBK-regulated payment frameworks, support M-Pesa + cards, provide hosted checkout + webhook verification + automated payout/split APIs, and reduce the risk of Doorstep holding regulated customer funds directly.

## 3. Kenyan Regulatory & Compliance Prerequisites

Before enabling `PAYMENTS_ENABLED=true`:

1. **Central Bank of Kenya (CBK) — National Payment System (NPS) Act:** Doorstep must **not** hold customer funds in an unregulated internal wallet or claim to offer "escrow" unless funds are held and disbursed through a CBK-licensed bank or Payment Service Provider (PSP) under an approved stakeholder/split-settlement arrangement.
2. **Office of the Data Protection Commissioner (ODPC) — Data Protection Act, 2019:** Update privacy notices and DPIA to cover M-Pesa phone numbers, transaction references, and payout bank/mobile details.
3. **KRA & Tax Compliance:** Confirm VAT, withholding tax, and eTIMS invoicing obligations for platform commission and provider payouts with Kenyan tax counsel.
4. **Consumer Protection & Dispute Resolution:** Define refund timelines, cancellation windows, and dispute evidence rules before live commercial transactions begin.

## 4. Database & Code Components Prepared

- **Migration:** `supabase/migrations/202612260001_messaging_quotations_payments.sql`
  - `payment_settings` (configurable commission bps, payout hold hours, preferred method, partner)
  - `payment_intents` (linked to `bookings` & `quotations`, `idempotency_key`)
  - `payment_events` (immutable append-only ledger with `gateway_event_id` uniqueness)
  - `provider_payouts`, `payment_refunds`, `payment_disputes` (all protected by RLS)
- **Server-side helpers:** `lib/payment-config.ts` (`isPaymentCollectionEnabled`, `calculateCommissionSplit`, `verifyWebhookHmac`)
- **Webhook scaffold:** `app/api/payments/webhook/route.ts`
- **Admin oversight:** `/dashboard/compliance` → **Payments & Ledger** tab
