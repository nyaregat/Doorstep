-- Run with supabase test db. All fixtures are rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(4);

create temporary table overview_users (admin_id uuid, customer_id uuid);
grant select on overview_users to authenticated;
with users as (
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values
    (gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     gen_random_uuid()::text || '@overview-test.invalid', 'test-hash', now(), '{}'::jsonb,
     '{"role":"customer","full_name":"Overview Admin"}'::jsonb, now(), now()),
    (gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     gen_random_uuid()::text || '@overview-test.invalid', 'test-hash', now(), '{}'::jsonb,
     '{"role":"customer","full_name":"Overview Customer"}'::jsonb, now(), now())
  returning id, raw_user_meta_data ->> 'full_name' as name
)
insert into overview_users
select (select id from users where name = 'Overview Admin'),
       (select id from users where name = 'Overview Customer');
insert into public.compliance_admins (user_id) select admin_id from overview_users;

select ok(not has_function_privilege('anon', 'public.get_admin_overview()', 'execute'),
  'anonymous users cannot execute the overview');
select set_config('request.jwt.claim.sub', (select customer_id::text from overview_users), true);
set local role authenticated;
select throws_ok('select public.get_admin_overview()', 'P0001', 'administrator access required',
  'ordinary customers cannot read marketplace totals');
reset role;
select set_config('request.jwt.claim.sub', (select admin_id::text from overview_users), true);
set local role authenticated;
select ok((public.get_admin_overview() ->> 'customers')::bigint >= 2,
  'overview returns customer counts including fixture accounts');
select ok((public.get_admin_overview() ->> 'total_bookings')::bigint >= 0,
  'administrator receives booking totals');
reset role;
select * from finish();
rollback;
