-- Part 1: Private 1-to-1 conversations, photo-ready messages, and user blocking
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id) on delete cascade,
  provider_id uuid not null references public.provider_profiles(profile_id) on delete cascade,
  booking_id uuid unique references public.bookings(id) on delete cascade,
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists conversations_direct_unique_idx
  on public.conversations (customer_id, provider_id)
  where booking_id is null;

create index if not exists conversations_customer_idx on public.conversations (customer_id, last_message_at desc);
create index if not exists conversations_provider_idx on public.conversations (provider_id, last_message_at desc);

alter table public.conversations enable row level security;
revoke all on public.conversations from anon, authenticated;
grant select on public.conversations to authenticated;
grant insert (customer_id, provider_id, booking_id) on public.conversations to authenticated;

create policy "conversations_read_participants" on public.conversations
  for select to authenticated
  using (customer_id = (select auth.uid()) or provider_id = (select auth.uid()));

create policy "conversations_insert_customer_or_booking" on public.conversations
  for insert to authenticated
  with check (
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
  );

create table if not exists public.user_blocks (
  id uuid primary key default gen_random_uuid(),
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null default '' check (char_length(reason) <= 500),
  created_at timestamptz not null default now(),
  unique (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

alter table public.user_blocks enable row level security;
revoke all on public.user_blocks from anon, authenticated;
grant select, insert, delete on public.user_blocks to authenticated;

create policy "user_blocks_read_own" on public.user_blocks
  for select to authenticated using (blocker_id = (select auth.uid()));

create policy "user_blocks_insert_own" on public.user_blocks
  for insert to authenticated with check (blocker_id = (select auth.uid()) and blocker_id <> blocked_id);

create policy "user_blocks_delete_own" on public.user_blocks
  for delete to authenticated using (blocker_id = (select auth.uid()));

create or replace function public.is_messaging_blocked(p_a uuid, p_b uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null
     or (select auth.uid()) not in (p_a, p_b) then
    raise exception 'You can only check messaging blocks involving your account';
  end if;

  return exists (
    select 1 from public.user_blocks
    where (blocker_id = p_a and blocked_id = p_b)
       or (blocker_id = p_b and blocked_id = p_a)
  );
end;
$$;
revoke all on function public.is_messaging_blocked(uuid, uuid) from public;
grant execute on function public.is_messaging_blocked(uuid, uuid) to authenticated;

-- Extend messages for conversation_id and future photo attachments
alter table public.messages alter column booking_id drop not null;
alter table public.messages add column if not exists conversation_id uuid references public.conversations(id) on delete cascade;
alter table public.messages add column if not exists message_kind text not null default 'text' check (message_kind in ('text', 'image', 'system'));
alter table public.messages add column if not exists attachment_path text;
alter table public.messages add column if not exists attachment_mime text;

create index if not exists messages_conversation_created_idx on public.messages (conversation_id, created_at);

-- Backfill conversations for existing bookings and link existing messages
insert into public.conversations (customer_id, provider_id, booking_id, last_message_at, created_at, updated_at)
select b.customer_id, b.provider_id, b.id, coalesce(max(m.created_at), b.created_at), b.created_at, now()
from public.bookings b
left join public.messages m on m.booking_id = b.id
group by b.id, b.customer_id, b.provider_id, b.created_at
on conflict (booking_id) do nothing;

update public.messages m
set conversation_id = c.id
from public.conversations c
where m.conversation_id is null
  and m.booking_id is not null
  and c.booking_id = m.booking_id;

create or replace function public.ensure_booking_conversation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.conversations (customer_id, provider_id, booking_id, last_message_at)
  values (new.customer_id, new.provider_id, new.id, new.created_at)
  on conflict (booking_id) do nothing;
  return new;
end;
$$;

drop trigger if exists bookings_create_conversation on public.bookings;
create trigger bookings_create_conversation
  after insert on public.bookings
  for each row execute procedure public.ensure_booking_conversation();

create or replace function public.sync_conversation_on_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.conversation_id is not null then
    update public.conversations
    set last_message_at = new.created_at, updated_at = now()
    where id = new.conversation_id;
  end if;
  return new;
end;
$$;

drop trigger if exists messages_sync_conversation on public.messages;
create trigger messages_sync_conversation
  after insert on public.messages
  for each row execute procedure public.sync_conversation_on_message();

grant insert (conversation_id, booking_id, sender_id, recipient_id, body, message_kind) on public.messages to authenticated;

drop policy if exists "messages_insert_booking_participant" on public.messages;
create policy "messages_insert_conversation_participant" on public.messages
  for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and message_kind = 'text'
    and not public.is_messaging_blocked(sender_id, recipient_id)
    and (
      (
        conversation_id is not null
        and exists (
          select 1 from public.conversations c
          where c.id = public.messages.conversation_id
            and (
              (c.customer_id = public.messages.sender_id and c.provider_id = public.messages.recipient_id)
              or (c.provider_id = public.messages.sender_id and c.customer_id = public.messages.recipient_id)
            )
            and (public.messages.booking_id is null or public.messages.booking_id = c.booking_id)
        )
      )
      or (
        conversation_id is null
        and booking_id is not null
        and exists (
          select 1 from public.bookings b
          where b.id = public.messages.booking_id
            and (
              (b.customer_id = public.messages.sender_id and b.provider_id = public.messages.recipient_id)
              or (b.provider_id = public.messages.sender_id and b.customer_id = public.messages.recipient_id)
            )
        )
      )
    )
  );

do $$
begin
  alter publication supabase_realtime add table public.messages;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.notifications;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

-- Part 2: Quotation revisions requiring explicit customer approval
alter table public.quotations add column if not exists revision_number integer not null default 1 check (revision_number >= 1);

create table if not exists public.quotation_revisions (
  id uuid primary key default gen_random_uuid(),
  quotation_id uuid not null references public.quotations(id) on delete cascade,
  booking_id uuid not null references public.bookings(id) on delete cascade,
  provider_id uuid not null references public.provider_profiles(profile_id) on delete cascade,
  customer_id uuid not null references public.profiles(id) on delete cascade,
  revision_number integer not null check (revision_number >= 2),
  amount numeric(12, 2) not null check (amount >= 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  message text not null check (char_length(message) between 5 and 2000),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  responded_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index if not exists quotation_revisions_one_pending_idx
  on public.quotation_revisions (quotation_id)
  where status = 'pending';

create index if not exists quotation_revisions_booking_idx
  on public.quotation_revisions (booking_id, created_at desc);

alter table public.quotation_revisions enable row level security;
revoke all on public.quotation_revisions from anon, authenticated;
grant select on public.quotation_revisions to authenticated;

create policy "quotation_revisions_read_participants" on public.quotation_revisions
  for select to authenticated
  using (customer_id = (select auth.uid()) or provider_id = (select auth.uid()));

create or replace function public.propose_quotation_revision(
  p_quotation_id uuid,
  p_amount numeric,
  p_currency text,
  p_message text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  q public.quotations%rowtype;
  b public.bookings%rowtype;
  actor uuid := auth.uid();
  next_rev integer;
  rev_id uuid;
begin
  if actor is null then raise exception 'Authentication required'; end if;
  if p_amount is null or p_amount < 0 then raise exception 'Enter a valid quotation amount'; end if;
  if p_currency is null or p_currency !~ '^[A-Z]{3}$' then raise exception 'Choose a valid currency'; end if;
  if char_length(trim(coalesce(p_message, ''))) < 5 then raise exception 'Add a clear note explaining the revision'; end if;

  select * into q from public.quotations where id = p_quotation_id for update;
  if not found or q.provider_id <> actor then raise exception 'Quotation not found'; end if;

  select * into b from public.bookings where id = q.booking_id for update;
  if b.status not in ('pending', 'proposed', 'accepted') then
    raise exception 'Quotation revisions are only allowed before work starts';
  end if;

  if q.status not in ('quoted', 'accepted') then
    raise exception 'This quotation is not eligible for revision';
  end if;

  if exists (select 1 from public.quotation_revisions where quotation_id = q.id and status = 'pending') then
    raise exception 'A revised quotation is already awaiting customer approval';
  end if;

  select coalesce(max(revision_number), q.revision_number) + 1
    into next_rev
    from public.quotation_revisions
    where quotation_id = q.id;

  insert into public.quotation_revisions (
    quotation_id, booking_id, provider_id, customer_id, revision_number, amount, currency, message, status
  )
  values (
    q.id, q.booking_id, q.provider_id, q.customer_id, next_rev, p_amount, p_currency, trim(p_message), 'pending'
  )
  returning id into rev_id;

  insert into public.notifications (user_id, booking_id, kind, body)
  values (
    q.customer_id,
    q.booking_id,
    'quotation_revision',
    'A provider sent a revised quotation (' || p_currency || ' ' || p_amount::text || ') for your approval.'
  );

  return rev_id;
end;
$$;
revoke all on function public.propose_quotation_revision(uuid, numeric, text, text) from public;
grant execute on function public.propose_quotation_revision(uuid, numeric, text, text) to authenticated;

create or replace function public.respond_to_quotation_revision(
  p_revision_id uuid,
  p_accept boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  rev public.quotation_revisions%rowtype;
  b public.bookings%rowtype;
  actor uuid := auth.uid();
begin
  if actor is null then raise exception 'Authentication required'; end if;
  select * into rev from public.quotation_revisions where id = p_revision_id for update;
  if not found or rev.customer_id <> actor or rev.status <> 'pending' then
    raise exception 'Quotation revision not found or already resolved';
  end if;

  select * into b from public.bookings where id = rev.booking_id for update;
  if b.status not in ('pending', 'proposed', 'accepted') then
    raise exception 'This booking is no longer open for quotation changes';
  end if;

  update public.quotation_revisions
  set status = case when p_accept then 'accepted' else 'declined' end,
      responded_at = now()
  where id = rev.id;

  if p_accept then
    update public.quotations
    set amount = rev.amount,
        currency = rev.currency,
        message = rev.message,
        revision_number = rev.revision_number,
        status = 'accepted'
    where id = rev.quotation_id;

    if b.status = 'pending' and b.preferred_at > now() then
      update public.bookings set status = 'accepted' where id = b.id;
    end if;
  end if;

  insert into public.notifications (user_id, booking_id, kind, body)
  values (
    rev.provider_id,
    rev.booking_id,
    'quotation_revision',
    case when p_accept
      then 'Customer approved your revised quotation (#' || rev.revision_number || ').'
      else 'Customer declined your revised quotation (#' || rev.revision_number || ').'
    end
  );
end;
$$;
revoke all on function public.respond_to_quotation_revision(uuid, boolean) from public;
grant execute on function public.respond_to_quotation_revision(uuid, boolean) to authenticated;

-- Part 3: Future platform-managed payment architecture (inactive by default)
create table if not exists public.payment_settings (
  id boolean primary key default true check (id),
  payments_enabled boolean not null default false,
  preferred_method text not null default 'mpesa' check (preferred_method in ('mpesa', 'card', 'bank_transfer')),
  gateway_provider text not null default 'unselected' check (gateway_provider in ('unselected', 'paystack', 'flutterwave', 'intasend', 'pesapal', 'safaricom_daraja')),
  commission_bps integer not null default 1000 check (commission_bps between 0 and 5000),
  payout_hold_hours integer not null default 24 check (payout_hold_hours between 0 and 720),
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

insert into public.payment_settings (id, payments_enabled, preferred_method, gateway_provider, commission_bps, payout_hold_hours)
values (true, false, 'mpesa', 'unselected', 1000, 24)
on conflict (id) do nothing;

alter table public.payment_settings enable row level security;
revoke all on public.payment_settings from anon, authenticated;
grant select on public.payment_settings to authenticated;

create policy "payment_settings_read_admin" on public.payment_settings
  for select to authenticated using (public.is_compliance_admin());

create or replace function public.update_payment_settings(
  p_preferred_method text,
  p_gateway_provider text,
  p_commission_bps integer,
  p_payout_hold_hours integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  affected integer;
begin
  if coalesce(public.is_compliance_admin(), false) is not true then
    raise exception 'administrator access required';
  end if;

  if p_preferred_method is null or p_preferred_method not in ('mpesa', 'card', 'bank_transfer') then
    raise exception 'Invalid payment method';
  end if;

  if p_gateway_provider is null or p_gateway_provider not in ('unselected', 'paystack', 'flutterwave', 'intasend', 'pesapal', 'safaricom_daraja') then
    raise exception 'Invalid payment provider';
  end if;

  if p_commission_bps is null or p_commission_bps not between 0 and 5000 then
    raise exception 'Invalid commission';
  end if;

  if p_payout_hold_hours is null or p_payout_hold_hours not between 0 and 720 then
    raise exception 'Invalid payout hold period';
  end if;

  update public.payment_settings
  set preferred_method = p_preferred_method,
      gateway_provider = p_gateway_provider,
      commission_bps = p_commission_bps,
      payout_hold_hours = p_payout_hold_hours,
      updated_by = (select auth.uid()),
      updated_at = now()
  where id = true;

  get diagnostics affected = row_count;

  if affected = 0 then
    raise exception 'Payment settings record not found';
  end if;
end;
$$;
revoke all on function public.update_payment_settings(text, text, integer, integer) from public;
grant execute on function public.update_payment_settings(text, text, integer, integer) to authenticated;

create table if not exists public.payment_intents (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete restrict,
  quotation_id uuid references public.quotations(id) on delete set null,
  customer_id uuid not null references public.profiles(id) on delete restrict,
  provider_id uuid not null references public.provider_profiles(profile_id) on delete restrict,
  gross_amount numeric(12, 2) not null check (gross_amount >= 0),
  commission_bps integer not null check (commission_bps between 0 and 5000),
  commission_amount numeric(12, 2) not null check (commission_amount >= 0),
  provider_net_amount numeric(12, 2) not null check (provider_net_amount >= 0),
  currency text not null default 'KES' check (currency ~ '^[A-Z]{3}$'),
  payment_method text not null default 'mpesa' check (payment_method in ('mpesa', 'card', 'bank_transfer')),
  gateway_provider text not null,
  idempotency_key text not null unique,
  gateway_reference text unique,
  status text not null default 'draft' check (status in ('draft', 'awaiting_partner', 'pending', 'confirmed', 'failed', 'refunded', 'disputed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (gross_amount = commission_amount + provider_net_amount)
);

create index if not exists payment_intents_booking_idx on public.payment_intents (booking_id, created_at desc);
alter table public.payment_intents enable row level security;
revoke all on public.payment_intents from anon, authenticated;
grant select on public.payment_intents to authenticated;

create policy "payment_intents_read_participants_or_admin" on public.payment_intents
  for select to authenticated
  using (customer_id = (select auth.uid()) or provider_id = (select auth.uid()) or public.is_compliance_admin());

create table if not exists public.payment_events (
  id uuid primary key default gen_random_uuid(),
  payment_intent_id uuid not null references public.payment_intents(id) on delete restrict,
  booking_id uuid not null references public.bookings(id) on delete restrict,
  event_type text not null check (char_length(event_type) between 1 and 80),
  gateway_event_id text unique,
  actor_id uuid references public.profiles(id) on delete set null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists payment_events_intent_idx on public.payment_events (payment_intent_id, created_at);
alter table public.payment_events enable row level security;
revoke all on public.payment_events from anon, authenticated;
grant select on public.payment_events to authenticated;

create policy "payment_events_read_participants_or_admin" on public.payment_events
  for select to authenticated
  using (
    public.is_compliance_admin()
    or exists (
      select 1 from public.payment_intents pi
      where pi.id = payment_events.payment_intent_id
        and (pi.customer_id = (select auth.uid()) or pi.provider_id = (select auth.uid()))
    )
  );

create or replace function public.prevent_payment_event_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'payment_events is an immutable ledger';
end;
$$;

drop trigger if exists payment_events_immutable on public.payment_events;
create trigger payment_events_immutable
  before update or delete on public.payment_events
  for each row execute procedure public.prevent_payment_event_mutation();

create table if not exists public.provider_payouts (
  id uuid primary key default gen_random_uuid(),
  payment_intent_id uuid not null unique references public.payment_intents(id) on delete restrict,
  booking_id uuid not null references public.bookings(id) on delete restrict,
  provider_id uuid not null references public.provider_profiles(profile_id) on delete restrict,
  amount numeric(12, 2) not null check (amount >= 0),
  currency text not null default 'KES' check (currency ~ '^[A-Z]{3}$'),
  status text not null default 'pending_completion' check (status in ('pending_completion', 'eligible', 'scheduled', 'paid', 'on_hold', 'failed')),
  completion_confirmed_at timestamptz,
  payout_reference text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.provider_payouts enable row level security;
revoke all on public.provider_payouts from anon, authenticated;
grant select on public.provider_payouts to authenticated;

create policy "provider_payouts_read_owner_or_admin" on public.provider_payouts
  for select to authenticated
  using (provider_id = (select auth.uid()) or public.is_compliance_admin());

create table if not exists public.payment_refunds (
  id uuid primary key default gen_random_uuid(),
  payment_intent_id uuid not null references public.payment_intents(id) on delete restrict,
  booking_id uuid not null references public.bookings(id) on delete restrict,
  requested_by uuid not null references public.profiles(id) on delete restrict,
  amount numeric(12, 2) not null check (amount > 0),
  reason text not null check (char_length(reason) between 5 and 1000),
  status text not null default 'requested' check (status in ('requested', 'approved', 'rejected', 'processed')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.payment_refunds enable row level security;
revoke all on public.payment_refunds from anon, authenticated;
grant select on public.payment_refunds to authenticated;

create policy "payment_refunds_read_participants_or_admin" on public.payment_refunds
  for select to authenticated
  using (
    public.is_compliance_admin()
    or exists (
      select 1 from public.payment_intents pi
      where pi.id = payment_refunds.payment_intent_id
        and (pi.customer_id = (select auth.uid()) or pi.provider_id = (select auth.uid()))
    )
  );

create table if not exists public.payment_disputes (
  id uuid primary key default gen_random_uuid(),
  payment_intent_id uuid not null references public.payment_intents(id) on delete restrict,
  booking_id uuid not null references public.bookings(id) on delete restrict,
  opened_by uuid not null references public.profiles(id) on delete restrict,
  reason text not null check (char_length(reason) between 5 and 2000),
  status text not null default 'open' check (status in ('open', 'under_review', 'resolved_customer', 'resolved_provider', 'closed')),
  resolution_note text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.payment_disputes enable row level security;
revoke all on public.payment_disputes from anon, authenticated;
grant select on public.payment_disputes to authenticated;

create policy "payment_disputes_read_participants_or_admin" on public.payment_disputes
  for select to authenticated
  using (
    public.is_compliance_admin()
    or exists (
      select 1 from public.payment_intents pi
      where pi.id = payment_disputes.payment_intent_id
        and (pi.customer_id = (select auth.uid()) or pi.provider_id = (select auth.uid()))
    )
  );

