-- Individual approval is separate from category review and credential checks.
-- Existing providers start pending. Staff must review before publication.
create table public.provider_approvals (
  provider_id uuid primary key references public.provider_profiles(profile_id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'under_review', 'approved', 'rejected', 'suspended')),
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  updated_at timestamptz not null default now(),
  check (status = 'pending' or (reviewed_by is not null and reviewed_at is not null))
);
alter table public.provider_approvals enable row level security;
revoke all on public.provider_approvals from anon, authenticated;
grant select on public.provider_approvals to authenticated;
create policy provider_approvals_read on public.provider_approvals for select to authenticated
  using (provider_id = (select auth.uid()) or public.is_compliance_admin());
insert into public.provider_approvals (provider_id) select profile_id from public.provider_profiles;

create function public.seed_provider_approval() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.provider_approvals (provider_id) values (new.profile_id);
  return new;
end;
$$;
revoke all on function public.seed_provider_approval() from public;
create trigger provider_approval_seed after insert on public.provider_profiles
  for each row execute function public.seed_provider_approval();

-- Changes to the category require a fresh individual decision.
create function public.reset_provider_approval() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.category_id is distinct from new.category_id then
    update public.provider_approvals set status = 'pending', reviewed_by = null,
      reviewed_at = null, updated_at = now() where provider_id = new.profile_id;
  end if;
  return new;
end;
$$;
revoke all on function public.reset_provider_approval() from public;
create trigger provider_approval_reset after update of category_id on public.provider_profiles
  for each row execute function public.reset_provider_approval();

-- Preserve the original function OID so existing policies use the new gate.
create function public.category_credentials_are_current(p_category_id uuid, p_provider_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.category_compliance cc
    join public.categories c on c.id = cc.category_id and c.active
    where cc.category_id = p_category_id and cc.state = 'approved'
      and not exists (
        select 1 from unnest(cc.required_verification_kinds) required(kind)
        where not exists (
          select 1 from public.worker_verifications v
          where v.provider_id = p_provider_id and v.kind = required.kind and v.status = 'approved'
            and (v.expires_on is null or v.expires_on >= current_date)
            and v.credential_name <> '' and v.issuing_authority <> ''
            and (required.kind = 'reference' or v.evidence_path is not null)
        )
      )
      and (lower(trim(c.name)) <> 'electrical' or exists (
        select 1 from public.worker_verifications v
        where v.provider_id = p_provider_id and v.kind = 'professional_licence' and v.status = 'approved'
          and upper(trim(v.issuing_authority)) in ('EPRA', 'ENERGY AND PETROLEUM REGULATORY AUTHORITY')
          and nullif(trim(v.credential_name), '') is not null
          and nullif(trim(v.credential_number), '') is not null and nullif(trim(v.scope), '') is not null
          and v.evidence_path is not null and v.expires_on >= current_date
      ))
  );
$$;
revoke all on function public.category_credentials_are_current(uuid, uuid) from public, anon, authenticated;
create or replace function public.category_is_launch_approved(p_category_id uuid, p_provider_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.provider_approvals a
    join public.provider_profiles p on p.profile_id = a.provider_id
    where a.provider_id = p_provider_id and a.status = 'approved'
      and p.category_id = p_category_id and not p.paused
      and public.category_credentials_are_current(p_category_id, p_provider_id)
  );
$$;
revoke all on function public.category_is_launch_approved(uuid, uuid) from public;
grant execute on function public.category_is_launch_approved(uuid, uuid) to anon, authenticated;

create function public.review_provider_approval(p_provider_id uuid, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
declare previous text;
begin
  if not public.is_compliance_admin() then raise exception 'administrator access required'; end if;
  if p_status not in ('under_review', 'approved', 'rejected', 'suspended') then raise exception 'invalid decision'; end if;
  select status into previous from public.provider_approvals where provider_id = p_provider_id for update;
  if not found then raise exception 'provider not found'; end if;
  if p_status = 'approved' and not exists (
    select 1 from public.provider_profiles p where p.profile_id = p_provider_id and not p.paused
      and public.category_credentials_are_current(p.category_id, p.profile_id)
  ) then raise exception 'category or credentials are not approved'; end if;
  update public.provider_approvals set status = p_status, reviewed_by = (select auth.uid()),
    reviewed_at = now(), updated_at = now() where provider_id = p_provider_id;
  insert into public.compliance_audit_events (actor_id, event_kind, record_id, from_state, to_state)
    values ((select auth.uid()), 'provider_approval', p_provider_id, previous, p_status);
end;
$$;
revoke all on function public.review_provider_approval(uuid, text) from public;
grant execute on function public.review_provider_approval(uuid, text) to authenticated;

-- Staff-only queue exposes the minimum profile information needed for review.
create function public.get_provider_review_queue()
returns table (provider_id uuid, business_name text, category_name text, status text, eligible_credentials boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_compliance_admin() then raise exception 'administrator access required'; end if;
  return query select p.profile_id, p.business_name, c.name, a.status,
    public.category_credentials_are_current(p.category_id, p.profile_id)
  from public.provider_approvals a join public.provider_profiles p on p.profile_id = a.provider_id
  left join public.categories c on c.id = p.category_id order by a.updated_at desc;
end;
$$;
revoke all on function public.get_provider_review_queue() from public;
grant execute on function public.get_provider_review_queue() to authenticated;

-- Public discovery must also exclude the signed-in owner's unpublished rows,
-- which are deliberately readable through separate owner RLS policies.
create function public.eligible_provider_ids(p_ids uuid[])
returns table (provider_id uuid) language sql stable security definer set search_path = '' as $$
  select p.profile_id from public.provider_profiles p
  where p.profile_id = any(p_ids) and public.category_is_launch_approved(p.category_id, p.profile_id);
$$;
revoke all on function public.eligible_provider_ids(uuid[]) from public;
grant execute on function public.eligible_provider_ids(uuid[]) to anon, authenticated;
