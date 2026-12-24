create or replace function public.get_admin_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  if not public.is_compliance_admin() then
    raise exception 'administrator access required';
  end if;

  select jsonb_build_object(
    'customers', (select count(*) from public.profiles where role = 'customer'),
    'providers', (select count(*) from public.profiles where role = 'provider'),
    'provider_profiles', (select count(*) from public.provider_profiles),
    'pending_provider_profiles', (
      select count(*)
      from public.provider_profiles p
      join public.category_compliance c on c.category_id = p.category_id
      where not p.paused and c.state in ('pending', 'approved')
        and not public.category_is_launch_approved(p.category_id, p.profile_id)
    ),
    'approved_provider_profiles', (
      select count(*)
      from public.provider_profiles p
      where not p.paused and public.category_is_launch_approved(p.category_id, p.profile_id)
    ),
    'total_bookings', (select count(*) from public.bookings),
    'active_bookings', (
      select count(*)
      from public.bookings
      where status in ('pending', 'proposed', 'accepted', 'in_progress')
    ),
    'completed_bookings', (select count(*) from public.bookings where status = 'completed'),
    'cancelled_bookings', (select count(*) from public.bookings where status = 'cancelled'),
    'open_reports', (
      select count(*)
      from public.trust_reports
      where status in ('received', 'in_review')
    )
  ) into result;

  return result;
end;
$$;

revoke all on function public.get_admin_overview() from public;
grant execute on function public.get_admin_overview() to authenticated;
