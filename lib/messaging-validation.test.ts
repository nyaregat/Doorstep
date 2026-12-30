import { describe, expect, it } from 'vitest';
import { resolveMessagingBlockCheck } from './messaging-validation';

describe('messaging block checks', () => {
  it('fails closed when the block lookup errors', () => {
    expect(resolveMessagingBlockCheck(false, new Error('RPC unavailable'))).toBe('unavailable');
  });

  it('blocks when either direction is reported as blocked', () => {
    expect(resolveMessagingBlockCheck(true, null)).toBe('blocked');
  });

  it('allows only a successful unblocked lookup', () => {
    expect(resolveMessagingBlockCheck(false, null)).toBe('allowed');
  });
});
