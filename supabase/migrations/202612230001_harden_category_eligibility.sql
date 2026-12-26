-- Enforce minimum electrical credential requirements even if a category review
-- omits them. The issuing authority and scope must be checked by a reviewer.
create or replace function public.category_is_launch_approved(p_category_id uuid, p_provider_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.category_compliance cc
    join public.categories c on c.id = cc.category_id and c.active
    where cc.category_id = p_category_id and cc.state = 'approved'
      and not exists (
        select 1 from unnest(cc.required_verification_kinds) required(kind)
        where not exists (
          select 1 from public.worker_verifications v
          where v.provider_id = p_provider_id
            and v.kind = required.kind and v.status = 'approved'
            and (v.expires_on is null or v.expires_on >= current_date)
            and v.credential_name <> '' and v.issuing_authority <> ''
            and (required.kind = 'reference' or v.evidence_path is not null)
        )
      )
      and (
        lower(trim(c.name)) <> 'electrical'
        or exists (
          select 1 from public.worker_verifications v
          where v.provider_id = p_provider_id
            and v.kind = 'professional_licence' and v.status = 'approved'
            and upper(trim(v.issuing_authority)) in ('EPRA', 'ENERGY AND PETROLEUM REGULATORY AUTHORITY')
            and nullif(trim(v.credential_name), '') is not null
            and nullif(trim(v.credential_number), '') is not null
            and nullif(trim(v.scope), '') is not null
            and v.evidence_path is not null
            and v.expires_on >= current_date
        )
      )
  );
$$;
revoke all on function public.category_is_launch_approved(uuid, uuid) from public;
grant execute on function public.category_is_launch_approved(uuid, uuid) to anon, authenticated;
