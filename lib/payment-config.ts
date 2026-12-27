import { createHmac, timingSafeEqual } from 'node:crypto';

export function isPaymentCollectionEnabled(value = process.env.PAYMENTS_ENABLED): boolean {
  return value?.trim().toLowerCase() === 'true';
}

export type PaymentGatewayPartner =
  | 'unselected'
  | 'paystack'
  | 'flutterwave'
  | 'intasend'
  | 'pesapal'
  | 'safaricom_daraja';

export type CommissionSplit = {
  grossAmount: number;
  commissionBps: number;
  commissionAmount: number;
  providerNetAmount: number;
};

/**
 * Computes platform commission and provider net payout in 2-decimal currency units
 * using integer minor-unit arithmetic so gross === commission + providerNet.
 */
export function calculateCommissionSplit(grossAmount: number, commissionBps: number): CommissionSplit {
  if (!Number.isFinite(grossAmount) || grossAmount < 0) {
    throw new Error('Gross amount must be non-negative');
  }
  if (!Number.isInteger(commissionBps) || commissionBps < 0 || commissionBps > 5000) {
    throw new Error('Commission bps must be between 0 and 5000');
  }
  const grossCents = Math.round(grossAmount * 100);
  const commissionCents = Math.round((grossCents * commissionBps) / 10000);
  const netCents = grossCents - commissionCents;
  return {
    grossAmount: grossCents / 100,
    commissionBps,
    commissionAmount: commissionCents / 100,
    providerNetAmount: netCents / 100,
  };
}

/**
 * Timing-safe HMAC-SHA256 verification for payment gateway webhook callbacks.
 */
export function verifyWebhookHmac(rawBody: string, signature: string | null, secret: string | undefined): boolean {
  if (!signature || !secret) return false;
  const cleaned = signature.trim().replace(/^sha256=/i, '');
  if (!/^[0-9a-f]{64}$/i.test(cleaned)) return false;
  const expected = createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex');
  return timingSafeEqual(Buffer.from(cleaned, 'hex'), Buffer.from(expected, 'hex'));
}
