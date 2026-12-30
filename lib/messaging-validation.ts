export type MessagingBlockCheck = 'allowed' | 'blocked' | 'unavailable';

/** Treat a failed block lookup as unavailable rather than allowing a write to continue. */
export function resolveMessagingBlockCheck(blocked: unknown, error: unknown): MessagingBlockCheck {
  if (error) return 'unavailable';
  return blocked === true ? 'blocked' : 'allowed';
}
