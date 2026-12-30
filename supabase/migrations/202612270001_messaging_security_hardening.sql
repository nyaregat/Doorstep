-- Messaging and payment-ledger hardening.
-- Apply after 202612260001_messaging_quotations_payments.sql.
-- This forward migration preserves existing conversations and messages.

drop policy if exists "conversations_insert_customer_or_booking" on public.conversations;
create policy "conversations_insert_customer_or_booking" on public.conversations
  for insert to authenticated
  with check (
    not public.is_messaging_blocked(customer_id, provider_id)
    and (
      (
        booking_id is null
        and customer_id = (select auth.uid())
        and exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'customer')
        and exists (
          select 1 from public.provider_profiles p
          where p.profile_id = public.conversations.provider_id
            and not p.paused
            and public.category_is_launch_approved(p.category_id, p.profile_id)
        )
      )
      or (
        booking_id is not null
        and exists (
          select 1 from public.bookings b
          where b.id = public.conversations.booking_id
            and b.customer_id = public.conversations.customer_id
            and b.provider_id = public.conversations.provider_id
            and (b.customer_id = (select auth.uid()) or b.provider_id = (select auth.uid()))
        )
      )
    )
  );

create or replace function public.prevent_payment_event_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'payment_events is an immutable ledger';
end;
$$;
revoke all on function public.prevent_payment_event_mutation() from public;
