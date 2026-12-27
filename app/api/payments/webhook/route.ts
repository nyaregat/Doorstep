import { NextResponse } from 'next/server';

/**
 * Payment webhook intentionally disabled.
 *
 * This endpoint must remain unavailable until a licensed payment partner
 * is selected and its signature verification, event validation, idempotent
 * ledger writes and payment-state transitions are implemented and tested.
 */
export async function POST() {
  return NextResponse.json(
    { error: 'Payment partner integration is not available.' },
    { status: 503 },
  );
}
