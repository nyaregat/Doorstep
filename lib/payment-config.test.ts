import { describe, expect, it } from 'vitest';
import { createHmac } from 'node:crypto';
import { calculateCommissionSplit, isPaymentCollectionEnabled, verifyWebhookHmac } from './payment-config';

describe('payment collection gate', () => {
  it('stays disabled by default and for non-true values', () => {
    expect(isPaymentCollectionEnabled(undefined)).toBe(false);
    expect(isPaymentCollectionEnabled('')).toBe(false);
    expect(isPaymentCollectionEnabled('false')).toBe(false);
    expect(isPaymentCollectionEnabled('1')).toBe(false);
  });

  it('enables only when PAYMENTS_ENABLED is explicitly true', () => {
    expect(isPaymentCollectionEnabled('true')).toBe(true);
    expect(isPaymentCollectionEnabled(' TRUE ')).toBe(true);
  });

  it('computes exact commission splits without rounding drift', () => {
    const split = calculateCommissionSplit(2550, 1000);
    expect(split.commissionAmount).toBe(255);
    expect(split.providerNetAmount).toBe(2295);
    expect(split.commissionAmount + split.providerNetAmount).toBe(split.grossAmount);
  });

  it('verifies HMAC-SHA256 webhook signatures in constant time', () => {
    const payload = '{"event":"charge.success","id":"evt_1"}';
    const secret = 'test-webhook-secret';
    const sig = createHmac('sha256', secret).update(payload, 'utf8').digest('hex');
    expect(verifyWebhookHmac(payload, sig, secret)).toBe(true);
    expect(verifyWebhookHmac(payload, `sha256=${sig}`, secret)).toBe(true);
    expect(verifyWebhookHmac(payload, '0'.repeat(64), secret)).toBe(false);
    expect(verifyWebhookHmac(payload, null, secret)).toBe(false);
  });
});
