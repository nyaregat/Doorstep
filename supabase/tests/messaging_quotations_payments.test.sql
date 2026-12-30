-- Run only against the disposable local Supabase database with `supabase test db --local`.
-- Every fixture is synthetic and the enclosing transaction is rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(17);

create temporary table messaging_fixture (
  customer_a uuid not null,
  customer_b uuid not null,
  provider_a uuid not null,
  provider_b uuid not null,
  compliance_admin uuid not null,
  category_id uuid not null,
  service_id uuid,
  booking_id uuid,
  unauthorized_booking_id uuid,
  conversation_id uuid,
  message_id uuid,
  quotation_id uuid,
  revision_id uuid,
  payment_intent_id uuid,
  payment_event_id uuid
);

with customer_a as (
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values (gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
    'customer-a@messaging-test.invalid', 'test-hash', now(), '{}',
    '{"role":"customer","full_name":"Synthetic Customer A"}', now(), now()) returning id
), customer_b as (
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values (gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
    'customer-b@messaging-test.invalid', 'test-hash', now(), '{}',
    '{"role":"customer","full_name":"Synthetic Customer B"}', now(), now()) returning id
), provider_a as (
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values (gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
    'provider-a@messaging-test.invalid', 'test-hash', now(), '{}',
    '{"role":"provider","full_name":"Synthetic Provider A","business_name":"Provider A","category":"Plumbing","location":"Juja"}', now(), now()) returning id
), provider_b as (
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values (gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
    'provider-b@messaging-test.invalid', 'test-hash', now(), '{}',
    '{"role":"provider","full_name":"Synthetic Provider B","business_name":"Provider B","category":"Plumbing","location":"Ruiru"}', now(), now()) returning id
), compliance_admin as (
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values (gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
    'compliance-admin@messaging-test.invalid', 'test-hash', now(), '{}',
    '{"role":"customer","full_name":"Synthetic Compliance Admin"}', now(), now()) returning id
)
insert into messaging_fixture (customer_a, customer_b, provider_a, provider_b, compliance_admin, category_id)
select customer_a.id, customer_b.id, provider_a.id, provider_b.id, compliance_admin.id,
  (select id from public.categories where name = 'Plumbing')
from customer_a, customer_b, provider_a, provider_b, compliance_admin;

insert into public.compliance_admins (user_id)
select compliance_admin from messaging_fixture;

update public.category_compliance
set state = 'approved', reviewed_by = (select compliance_admin from messaging_fixture),
    reviewed_at = now(), review_reference = 'synthetic messaging test'
where category_id = (select category_id from messaging_fixture);

update public.provider_approvals
set status = 'approved', reviewed_by = (select compliance_admin from messaging_fixture),
    reviewed_at = now(), updated_at = now()
where provider_id in (select provider_a from messaging_fixture union all select provider_b from messaging_fixture);

insert into public.services (provider_id, name, description, starting_price, currency, active)
select provider_a, 'Synthetic plumbing service', 'Synthetic service for database security tests', 1000, 'KES', true
from messaging_fixture;
update messaging_fixture f set service_id = s.id
from public.services s where s.provider_id = f.provider_a and s.name = 'Synthetic plumbing service';

-- A direct conversation is readable by its participants and remains readable after a block.
select set_config('request.jwt.claim.sub', (select customer_a::text from messaging_fixture), true);
set local role authenticated;
insert into public.conversations (customer_id, provider_id)
select customer_a, provider_a from messaging_fixture
;
update messaging_fixture f set conversation_id = c.id
from public.conversations c where c.customer_id = f.customer_a and c.provider_id = f.provider_a and c.booking_id is null;

insert into public.user_blocks (blocker_id, blocked_id, reason)
select customer_a, provider_a, 'synthetic customer block' from messaging_fixture;
select ok(public.is_messaging_blocked((select customer_a from messaging_fixture), (select provider_a from messaging_fixture)),
  'customer block is detected in both directions');

select set_config('request.jwt.claim.sub', (select provider_a::text from messaging_fixture), true);
select ok(public.is_messaging_blocked((select customer_a from messaging_fixture), (select provider_a from messaging_fixture)),
  'provider sees the customer block when checking the pair');

select set_config('request.jwt.claim.sub', (select customer_a::text from messaging_fixture), true);
select is((select count(*)::integer from public.conversations where id = (select conversation_id from messaging_fixture)), 1,
  'existing conversation remains readable to its participant after blocking');

-- Provider B blocks Customer B; the customer cannot create a direct conversation until unblocked.
select set_config('request.jwt.claim.sub', (select provider_b::text from messaging_fixture), true);
insert into public.user_blocks (blocker_id, blocked_id, reason)
select provider_b, customer_b, 'synthetic provider block' from messaging_fixture;
select set_config('request.jwt.claim.sub', (select customer_b::text from messaging_fixture), true);
do $$
declare failed boolean := false;
begin
  begin
    insert into public.conversations (customer_id, provider_id)
    select customer_b, provider_b from messaging_fixture;
  exception when insufficient_privilege then failed := true;
  end;
  if not failed then raise exception 'blocked customer conversation insert unexpectedly succeeded'; end if;
end $$;
select ok(public.is_messaging_blocked((select customer_b from messaging_fixture), (select provider_b from messaging_fixture)),
  'provider block is detected for the customer');

select set_config('request.jwt.claim.sub', (select provider_b::text from messaging_fixture), true);
delete from public.user_blocks where blocker_id = (select provider_b from messaging_fixture)
  and blocked_id = (select customer_b from messaging_fixture);
select set_config('request.jwt.claim.sub', (select customer_b::text from messaging_fixture), true);
insert into public.conversations (customer_id, provider_id)
select customer_b, provider_b from messaging_fixture;
select ok(true, 'unblocking restores permitted direct conversation creation');

-- A provider cannot create a customer-initiated direct conversation.
select set_config('request.jwt.claim.sub', (select provider_a::text from messaging_fixture), true);
do $$
declare failed boolean := false;
begin
  begin
    insert into public.conversations (customer_id, provider_id)
    select customer_b, provider_a from messaging_fixture;
  exception when insufficient_privilege then failed := true;
  end;
  if not failed then raise exception 'provider direct conversation insert unexpectedly succeeded'; end if;
end $$;
select ok(true, 'provider cannot initiate a new direct conversation');

-- Remove the first block so the message policy can be tested independently.
delete from public.user_blocks where blocker_id = (select customer_a from messaging_fixture)
  and blocked_id = (select provider_a from messaging_fixture);
insert into public.messages (conversation_id, booking_id, sender_id, recipient_id, body, message_kind)
select conversation_id, null, customer_a, provider_a, 'Synthetic message body', 'text' from messaging_fixture;
update messaging_fixture f set message_id = m.id
from public.messages m where m.conversation_id = f.conversation_id and m.body = 'Synthetic message body';

select set_config('request.jwt.claim.sub', (select customer_b::text from messaging_fixture), true);
select is((select count(*)::integer from public.messages where id = (select message_id from messaging_fixture)), 0,
  'non-participants cannot read messages');
do $$
declare failed boolean := false;
begin
  begin
    insert into public.messages (conversation_id, booking_id, sender_id, recipient_id, body, message_kind)
    select conversation_id, null, customer_b, provider_a, 'Unauthorized message', 'text' from messaging_fixture;
  exception when insufficient_privilege then failed := true;
  end;
  if not failed then raise exception 'non-participant message insert unexpectedly succeeded'; end if;
end $$;
select ok(true, 'non-participants cannot insert messages');

select set_config('request.jwt.claim.sub', (select provider_a::text from messaging_fixture), true);
update public.messages set read_at = now() where id = (select message_id from messaging_fixture);
select ok((select read_at is not null from public.messages where id = (select message_id from messaging_fixture)),
  'the message recipient can update the read receipt');
select set_config('request.jwt.claim.sub', (select customer_a::text from messaging_fixture), true);
do $$
declare changed integer;
begin
  update public.messages set read_at = null where id = (select message_id from messaging_fixture);
  get diagnostics changed = row_count;
  if changed <> 0 then raise exception 'message sender unexpectedly updated a read receipt'; end if;
end $$;
select ok(true, 'the message sender cannot update the recipient read receipt');

-- Create a quotation fixture as the database owner, then test participant-only reads.
reset role;
insert into public.bookings (customer_id, provider_id, service_id, request_kind, description, location, preferred_at)
select customer_a, provider_a, service_id, 'quotation', 'Synthetic quotation request', 'Juja', now() + interval '2 days'
from messaging_fixture;
update messaging_fixture f set booking_id = b.id
from public.bookings b where b.customer_id = f.customer_a and b.provider_id = f.provider_a and b.description = 'Synthetic quotation request';

insert into public.bookings (customer_id, provider_id, service_id, request_kind, description, location, preferred_at)
select customer_a, provider_a, service_id, 'quotation', 'Synthetic unauthorized quotation request', 'Juja', now() + interval '3 days'
from messaging_fixture;
update messaging_fixture f set unauthorized_booking_id = b.id
from public.bookings b where b.customer_id = f.customer_a and b.provider_id = f.provider_a
  and b.description = 'Synthetic unauthorized quotation request';

insert into public.quotations (booking_id, provider_id, customer_id, amount, currency, message)
select booking_id, provider_a, customer_a, 2500, 'KES', 'Synthetic quotation' from messaging_fixture;
update messaging_fixture f set quotation_id = q.id
from public.quotations q where q.booking_id = f.booking_id;
insert into public.quotation_revisions (quotation_id, booking_id, provider_id, customer_id, revision_number, amount, currency, message, status)
select quotation_id, booking_id, provider_a, customer_a, 2, 2800, 'KES', 'Synthetic revision', 'pending'
from messaging_fixture;
update messaging_fixture f set revision_id = r.id
from public.quotation_revisions r where r.quotation_id = f.quotation_id;

select set_config('request.jwt.claim.sub', (select provider_b::text from messaging_fixture), true);
set local role authenticated;
select is((select count(*)::integer from public.quotations where id = (select quotation_id from messaging_fixture)), 0,
  'unauthorized users cannot read quotations');
select is((select count(*)::integer from public.quotation_revisions where id = (select revision_id from messaging_fixture)), 0,
  'unauthorized users cannot read quotation revisions');
do $$
declare failed boolean := false;
begin
  begin
    insert into public.quotations (booking_id, provider_id, customer_id, amount, currency, message)
    select unauthorized_booking_id, provider_a, customer_a, 3000, 'KES', 'Unauthorized quotation' from messaging_fixture;
  exception when insufficient_privilege then failed := true;
  end;
  if not failed then raise exception 'unauthorized quotation insert unexpectedly succeeded'; end if;
end $$;
select ok(true, 'unauthorized users cannot create quotations');

-- Provider B has the global update grant, but cannot update Provider A's quotation.
do $$
declare changed integer;
begin
  update public.quotations set amount = 1 where id = (select quotation_id from messaging_fixture);
  get diagnostics changed = row_count;
  if changed <> 0 then raise exception 'unauthorized quotation update unexpectedly succeeded'; end if;
end $$;
reset role;
select is((select amount from public.quotations where id = (select quotation_id from messaging_fixture)), 2500::numeric,
  'a provider cannot modify another provider''s quotation despite having the update grant');

reset role;
select is((select payments_enabled from public.payment_settings where id = true), false,
  'payments remain disabled by default');
insert into public.payment_intents (
  booking_id, quotation_id, customer_id, provider_id, gross_amount, commission_bps,
  commission_amount, provider_net_amount, currency, payment_method, gateway_provider, idempotency_key
)
select booking_id, quotation_id, customer_a, provider_a, 2500, 1000, 250, 2250, 'KES', 'mpesa', 'unselected',
  'synthetic-payment-intent-' || booking_id::text from messaging_fixture;
update messaging_fixture f set payment_intent_id = p.id
from public.payment_intents p where p.booking_id = f.booking_id;
insert into public.payment_events (payment_intent_id, booking_id, event_type)
select payment_intent_id, booking_id, 'synthetic.created' from messaging_fixture;
update messaging_fixture f set payment_event_id = e.id
from public.payment_events e where e.payment_intent_id = f.payment_intent_id;

set local role authenticated;
select set_config('request.jwt.claim.sub', (select customer_b::text from messaging_fixture), true);
do $$
declare failed boolean := false;
begin
  begin
    update public.payment_events set event_type = 'tampered' where id = (select payment_event_id from messaging_fixture);
  exception when insufficient_privilege then failed := true;
  end;
  if not failed then raise exception 'ordinary client payment-event update unexpectedly succeeded'; end if;
end $$;
select ok(true, 'ordinary clients cannot mutate payment events');
reset role;
do $$
declare failed boolean := false;
begin
  begin
    update public.payment_events set event_type = 'tampered' where id = (select payment_event_id from messaging_fixture);
  exception when sqlstate 'P0001' then failed := true;
  end;
  if not failed then raise exception 'payment-event immutability trigger did not reject mutation'; end if;
end $$;
select ok(true, 'payment-event immutability trigger rejects mutation');

select * from finish();
rollback;
