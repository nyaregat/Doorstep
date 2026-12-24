-- Run on a disposable Supabase database after all migrations.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(5);

create temporary table eligibility_fixture (provider_id uuid, category_id uuid);
with new_user as (
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values (gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
    gen_random_uuid()::text || '@eligibility-test.invalid', 'test-hash', now(), '{}'::jsonb,
    '{"role":"provider","full_name":"Test Provider","category":"Electrical"}'::jsonb, now(), now())
  returning id
)
insert into eligibility_fixture select id, (select id from public.categories where name = 'Electrical') from new_user;

update public.category_compliance set state = 'approved', reviewed_by = (select provider_id from eligibility_fixture),
  reviewed_at = now(), review_reference = 'Test review', required_verification_kinds = '{}'
where category_id = (select category_id from eligibility_fixture);
select ok(not public.category_is_launch_approved(category_id, provider_id),
  'electrical requires a licence even when category requirements are empty') from eligibility_fixture;

insert into public.worker_verifications (provider_id, kind, issuing_authority, credential_name,
  credential_number, scope, expires_on, evidence_path, status, reviewed_at)
select provider_id, 'professional_licence', 'EPRA', 'Test licence', 'TEST', 'Electrical test scope',
  current_date - 1, provider_id::text || '/professional_licence/test.pdf', 'approved', now()
from eligibility_fixture;
select ok(not public.category_is_launch_approved(category_id, provider_id),
  'expired electrical licence is rejected') from eligibility_fixture;
update public.worker_verifications set expires_on = current_date + 1 where provider_id = (select provider_id from eligibility_fixture);
select ok(public.category_is_launch_approved(category_id, provider_id),
  'current approved EPRA licence with evidence meets the minimum') from eligibility_fixture;
update public.worker_verifications set issuing_authority = 'Other' where provider_id = (select provider_id from eligibility_fixture);
select ok(not public.category_is_launch_approved(category_id, provider_id),
  'a licence from another authority is rejected') from eligibility_fixture;
update public.categories set active = false where id = (select category_id from eligibility_fixture);
select ok(not public.category_is_launch_approved(category_id, provider_id),
  'inactive categories cannot be published') from eligibility_fixture;
select * from finish();
rollback;
