'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { resolveMessagingBlockCheck } from '@/lib/messaging-validation';

export type BookingActionResult = { error?: string; message?: string; conversationId?: string };

async function signedIn() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle();
  return { supabase, user, role: profile?.role as string | undefined };
}

function refreshDashboards() {
  revalidatePath('/dashboard/customer');
  revalidatePath('/dashboard/provider');
}

export async function createBookingAction(formData: FormData): Promise<BookingActionResult> {
  const serviceId = String(formData.get('service_id') || '').trim();
  const kind = String(formData.get('request_kind') || 'booking');
  const description = String(formData.get('description') || '').trim();
  const location = String(formData.get('location') || '').trim();
  const preferredAt = String(formData.get('preferred_at') || '').trim();
  const date = new Date(preferredAt);
  if (
    !/^[0-9a-f-]{36}$/i.test(serviceId) ||
    !['booking', 'quotation'].includes(kind) ||
    description.length < 10 ||
    description.length > 2000 ||
    location.length < 2 ||
    location.length > 120 ||
    !Number.isFinite(date.getTime()) ||
    date <= new Date()
  ) {
    return { error: 'Add a clear description (at least 10 characters), neighbourhood, and future date/time.' };
  }
  try {
    const context = await signedIn();
    if (!context) return { error: 'Sign in as a customer to send a service request.' };
    if (context.role !== 'customer') return { error: 'Only customer accounts can request a service.' };
    const { data: service, error: serviceError } = await context.supabase
      .from('services')
      .select('provider_id')
      .eq('id', serviceId)
      .eq('active', true)
      .maybeSingle();
    if (serviceError || !service) return { error: 'This service is no longer available.' };
    const { error } = await context.supabase.from('bookings').insert({
      customer_id: context.user.id,
      provider_id: service.provider_id,
      service_id: serviceId,
      request_kind: kind,
      description,
      location,
      preferred_at: date.toISOString(),
    });
    if (error) return { error: 'We could not send your request. Check that the latest database migrations are applied.' };
    refreshDashboards();
    return { message: kind === 'quotation' ? 'Quotation request sent.' : 'Booking request sent.' };
  } catch {
    return { error: 'We could not reach the database. Check your Supabase setup and try again.' };
  }
}

export async function respondToBookingAction(formData: FormData): Promise<BookingActionResult> {
  const bookingId = String(formData.get('booking_id') || '');
  const status = String(formData.get('status') || '');
  const rawDate = String(formData.get('proposed_at') || '');
  const proposedAt = rawDate
    ? new Date(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(rawDate) ? `${rawDate}:00+03:00` : rawDate)
    : null;
  if (
    !/^[0-9a-f-]{36}$/i.test(bookingId) ||
    !['accepted', 'declined', 'proposed', 'in_progress', 'completed', 'cancelled'].includes(status) ||
    (status === 'proposed' && (!proposedAt || !Number.isFinite(proposedAt.getTime()) || proposedAt <= new Date()))
  ) {
    return { error: 'Choose a valid status and future alternative date, if needed.' };
  }
  try {
    const context = await signedIn();
    if (!context) return { error: 'Sign in to update this request.' };
    const { error } = await context.supabase.rpc('respond_to_booking', {
      p_booking_id: bookingId,
      p_next: status,
      p_proposed_at: status === 'proposed' ? proposedAt?.toISOString() : null,
      p_proposed_timezone: 'Africa/Nairobi',
    });
    if (error) {
      return {
        error:
          error.message.includes('not allowed') || error.message.includes('future')
            ? error.message
            : 'This request could not be updated. It may have changed or the migration is not applied.',
      };
    }
    refreshDashboards();
    return { message: 'Request updated.' };
  } catch {
    return { error: 'We could not reach the database. Try again.' };
  }
}

export async function sendQuotationAction(formData: FormData): Promise<BookingActionResult> {
  const bookingId = String(formData.get('booking_id') || '');
  const amount = Number(formData.get('amount'));
  const currency = String(formData.get('currency') || 'KES').trim().toUpperCase();
  const message = String(formData.get('message') || '').trim();
  if (
    !/^[0-9a-f-]{36}$/i.test(bookingId) ||
    !Number.isFinite(amount) ||
    amount < 0 ||
    amount > 9999999999.99 ||
    !/^[A-Z]{3}$/.test(currency) ||
    message.length < 5 ||
    message.length > 2000
  ) {
    return { error: 'Enter a valid amount, currency, and a short note.' };
  }
  try {
    const context = await signedIn();
    if (!context || context.role !== 'provider') return { error: 'Sign in with a provider account to send a quote.' };
    const { data: booking, error: bookingError } = await context.supabase
      .from('bookings')
      .select('customer_id')
      .eq('id', bookingId)
      .eq('provider_id', context.user.id)
      .eq('request_kind', 'quotation')
      .eq('status', 'pending')
      .maybeSingle();
    if (bookingError || !booking) return { error: 'This quotation request is no longer open.' };
    const { error } = await context.supabase.from('quotations').insert({
      booking_id: bookingId,
      provider_id: context.user.id,
      customer_id: booking.customer_id,
      amount,
      currency,
      message,
    });
    if (error) return { error: 'We could not send the quote. One quote may already exist for this request.' };
    refreshDashboards();
    return { message: 'Quotation sent.' };
  } catch {
    return { error: 'We could not reach the database. Try again.' };
  }
}

export async function respondToQuotationAction(formData: FormData): Promise<BookingActionResult> {
  const id = String(formData.get('quotation_id') || '');
  const accept = String(formData.get('accept')) === 'true';
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { error: 'Quotation not found.' };
  try {
    const context = await signedIn();
    if (!context || context.role !== 'customer') return { error: 'Sign in as a customer to respond to a quote.' };
    const { error } = await context.supabase.rpc('respond_to_quotation', { p_quotation_id: id, p_accept: accept });
    if (error) return { error: error.message.includes('passed') ? error.message : 'This quotation is no longer available.' };
    refreshDashboards();
    return { message: accept ? 'Quotation accepted.' : 'Quotation declined.' };
  } catch {
    return { error: 'We could not reach the database. Try again.' };
  }
}

export async function sendMessageAction(formData: FormData): Promise<BookingActionResult> {
  const bookingId = String(formData.get('booking_id') || '').trim();
  const conversationId = String(formData.get('conversation_id') || '').trim();
  const recipientId = String(formData.get('recipient_id') || '').trim();
  const body = String(formData.get('body') || '').trim();
  const hasBooking = /^[0-9a-f-]{36}$/i.test(bookingId);
  const hasConversation = /^[0-9a-f-]{36}$/i.test(conversationId);
  if ((!hasBooking && !hasConversation) || !/^[0-9a-f-]{36}$/i.test(recipientId) || body.length < 1 || body.length > 2000) {
    return { error: 'Write a message under 2,000 characters.' };
  }
  try {
    const context = await signedIn();
    if (!context) return { error: 'Sign in to message the other participant.' };

    const { data: blocked, error: blockCheckError } = await context.supabase.rpc('is_messaging_blocked', {
      p_a: context.user.id,
      p_b: recipientId,
    });
    const blockCheck = resolveMessagingBlockCheck(blocked, blockCheckError);
    if (blockCheck === 'unavailable') {
      return { error: 'Messaging is temporarily unavailable. Please try again shortly.' };
    }
    if (blockCheck === 'blocked') {
      return { error: 'Messaging is unavailable because one of the participants has blocked this conversation.' };
    }

    let resolvedConversationId = hasConversation ? conversationId : null;
    if (!resolvedConversationId && hasBooking) {
      const { data: conv } = await context.supabase
        .from('conversations')
        .select('id')
        .eq('booking_id', bookingId)
        .maybeSingle();
      resolvedConversationId = conv?.id || null;
    }

    const { error } = await context.supabase.from('messages').insert({
      conversation_id: resolvedConversationId,
      booking_id: hasBooking ? bookingId : null,
      sender_id: context.user.id,
      recipient_id: recipientId,
      body,
      message_kind: 'text',
    });
    if (error) return { error: 'Message could not be sent.' };
    refreshDashboards();
    return { message: 'Message sent.', conversationId: resolvedConversationId || undefined };
  } catch {
    return { error: 'We could not reach the database. Try again.' };
  }
}

export async function startConversationAction(formData: FormData): Promise<BookingActionResult> {
  const providerId = String(formData.get('provider_id') || '').trim();
  const body = String(formData.get('body') || '').trim();
  if (!/^[0-9a-f-]{36}$/i.test(providerId)) {
    return { error: 'Provider not found.' };
  }
  if (body.length > 2000) {
    return { error: 'Write a message under 2,000 characters.' };
  }
  try {
    const context = await signedIn();
    if (!context) return { error: 'Sign in as a customer to message this provider.' };
    if (context.role !== 'customer') return { error: 'Only customer accounts can start a provider inquiry.' };
    if (context.user.id === providerId) return { error: 'You cannot message your own profile.' };

    const { data: blocked, error: blockCheckError } = await context.supabase.rpc('is_messaging_blocked', {
      p_a: context.user.id,
      p_b: providerId,
    });
    const blockCheck = resolveMessagingBlockCheck(blocked, blockCheckError);
    if (blockCheck === 'unavailable') {
      return { error: 'Messaging is temporarily unavailable. Please try again shortly.' };
    }
    if (blockCheck === 'blocked') {
      return { error: 'Messaging is unavailable because one of the participants has blocked this conversation.' };
    }

    const { data: existing } = await context.supabase
      .from('conversations')
      .select('id')
      .eq('customer_id', context.user.id)
      .eq('provider_id', providerId)
      .is('booking_id', null)
      .maybeSingle();

    let conversationId = existing?.id as string | undefined;
    if (!conversationId) {
      const { data: created, error: createError } = await context.supabase
        .from('conversations')
        .insert({ customer_id: context.user.id, provider_id: providerId, booking_id: null })
        .select('id')
        .single();
      if (createError || !created) {
        return { error: 'Conversation could not be started. This provider may not be active.' };
      }
      conversationId = created.id;
    }

    if (body.length > 0) {
      const { error: msgError } = await context.supabase.from('messages').insert({
        conversation_id: conversationId,
        booking_id: null,
        sender_id: context.user.id,
        recipient_id: providerId,
        body,
        message_kind: 'text',
      });
      if (msgError) return { error: 'Conversation opened, but the message could not be sent.' };
    }

    refreshDashboards();
    return { message: body.length > 0 ? 'Message sent.' : 'Conversation ready.', conversationId };
  } catch {
    return { error: 'We could not reach the database. Try again.' };
  }
}

export async function blockUserAction(formData: FormData): Promise<BookingActionResult> {
  const blockedId = String(formData.get('blocked_id') || '').trim();
  const reason = String(formData.get('reason') || '').trim().slice(0, 500);
  if (!/^[0-9a-f-]{36}$/i.test(blockedId)) return { error: 'User not found.' };
  try {
    const context = await signedIn();
    if (!context) return { error: 'Sign in to update messaging preferences.' };
    if (context.user.id === blockedId) return { error: 'Invalid user.' };
    const { error } = await context.supabase
      .from('user_blocks')
      .upsert(
        { blocker_id: context.user.id, blocked_id: blockedId, reason },
        { onConflict: 'blocker_id,blocked_id', ignoreDuplicates: true }
      );
    if (error) return { error: 'Could not block this user.' };
    refreshDashboards();
    return { message: 'User blocked. Neither party can send new messages in this conversation.' };
  } catch {
    return { error: 'We could not reach the database. Try again.' };
  }
}

export async function unblockUserAction(formData: FormData): Promise<BookingActionResult> {
  const blockedId = String(formData.get('blocked_id') || '').trim();
  if (!/^[0-9a-f-]{36}$/i.test(blockedId)) return { error: 'User not found.' };
  try {
    const context = await signedIn();
    if (!context) return { error: 'Sign in to update messaging preferences.' };
    const { error } = await context.supabase
      .from('user_blocks')
      .delete()
      .eq('blocker_id', context.user.id)
      .eq('blocked_id', blockedId);
    if (error) return { error: 'Could not unblock this user.' };
    refreshDashboards();
    return { message: 'User unblocked.' };
  } catch {
    return { error: 'We could not reach the database. Try again.' };
  }
}

export async function proposeQuotationRevisionAction(formData: FormData): Promise<BookingActionResult> {
  const quotationId = String(formData.get('quotation_id') || '').trim();
  const amount = Number(formData.get('amount'));
  const currency = String(formData.get('currency') || 'KES').trim().toUpperCase();
  const message = String(formData.get('message') || '').trim();
  if (
    !/^[0-9a-f-]{36}$/i.test(quotationId) ||
    !Number.isFinite(amount) ||
    amount < 0 ||
    amount > 9999999999.99 ||
    !/^[A-Z]{3}$/.test(currency) ||
    message.length < 5 ||
    message.length > 2000
  ) {
    return { error: 'Enter a valid revised amount, currency, and explanation (at least 5 characters).' };
  }
  try {
    const context = await signedIn();
    if (!context || context.role !== 'provider') return { error: 'Sign in with a provider account to revise a quote.' };
    const { error } = await context.supabase.rpc('propose_quotation_revision', {
      p_quotation_id: quotationId,
      p_amount: amount,
      p_currency: currency,
      p_message: message,
    });
    if (error) return { error: error.message || 'Revised quotation could not be submitted.' };
    refreshDashboards();
    return { message: 'Revised quotation sent for customer approval.' };
  } catch {
    return { error: 'We could not reach the database. Try again.' };
  }
}

export async function respondToQuotationRevisionAction(formData: FormData): Promise<BookingActionResult> {
  const revisionId = String(formData.get('revision_id') || '').trim();
  const accept = String(formData.get('accept')) === 'true';
  if (!/^[0-9a-f-]{36}$/i.test(revisionId)) return { error: 'Quotation revision not found.' };
  try {
    const context = await signedIn();
    if (!context || context.role !== 'customer') return { error: 'Sign in as a customer to respond to a revised quote.' };
    const { error } = await context.supabase.rpc('respond_to_quotation_revision', {
      p_revision_id: revisionId,
      p_accept: accept,
    });
    if (error) return { error: error.message || 'This quotation revision is no longer available.' };
    refreshDashboards();
    return { message: accept ? 'Revised quotation approved.' : 'Revised quotation declined; original terms remain.' };
  } catch {
    return { error: 'We could not reach the database. Try again.' };
  }
}

export async function markMessagesReadAction(formData: FormData): Promise<BookingActionResult> {
  const bookingId = String(formData.get('booking_id') || '').trim();
  const conversationId = String(formData.get('conversation_id') || '').trim();
  const hasBooking = /^[0-9a-f-]{36}$/i.test(bookingId);
  const hasConversation = /^[0-9a-f-]{36}$/i.test(conversationId);
  if (!hasBooking && !hasConversation) return { error: 'Conversation not found.' };
  try {
    const context = await signedIn();
    if (!context) return { error: 'Sign in to update messages.' };
    let query = context.supabase
      .from('messages')
      .update({ read_at: new Date().toISOString() })
      .eq('recipient_id', context.user.id)
      .is('read_at', null);
    query = hasConversation ? query.eq('conversation_id', conversationId) : query.eq('booking_id', bookingId);
    const { error } = await query;
    if (error) return { error: 'Messages could not be marked as read.' };
    refreshDashboards();
    return { message: 'Conversation marked as read.' };
  } catch {
    return { error: 'We could not reach the database. Try again.' };
  }
}

export async function markNotificationReadAction(formData: FormData): Promise<BookingActionResult> {
  const id = String(formData.get('notification_id') || '');
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { error: 'Notification not found.' };
  try {
    const context = await signedIn();
    if (!context) return { error: 'Sign in to update notifications.' };
    const { error } = await context.supabase
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('id', id)
      .is('read_at', null);
    if (error) return { error: 'Notification could not be updated.' };
    refreshDashboards();
    return { message: 'Notification marked as read.' };
  } catch {
    return { error: 'We could not reach the database. Try again.' };
  }
}

export async function markAllNotificationsReadAction(): Promise<BookingActionResult> {
  try {
    const context = await signedIn();
    if (!context) return { error: 'Sign in to update notifications.' };
    const { error } = await context.supabase
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('user_id', context.user.id)
      .is('read_at', null);
    if (error) return { error: 'Notifications could not be marked as read.' };
    refreshDashboards();
    return { message: 'All notifications marked as read.' };
  } catch {
    return { error: 'We could not reach the database. Try again.' };
  }
}

