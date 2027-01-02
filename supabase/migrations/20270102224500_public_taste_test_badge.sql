begin;

-- The owner policy still permits history and saving. Public callers use only the type RPC.
drop policy if exists "Anyone reads public taste test results"
  on public.taste_test_results;
revoke select on table public.taste_test_results from public, anon;

create function public.get_public_taste_test_badge(p_user_id uuid)
returns table (type_slug text)
language sql
stable
security definer
set search_path = ''
as $$
  select result.type_slug
  from public.taste_test_results as result
  where result.user_id = p_user_id and result.is_public
  order by result.created_at desc, result.id desc
  limit 1
$$;

revoke all on function public.get_public_taste_test_badge(uuid) from public;
grant execute on function public.get_public_taste_test_badge(uuid) to anon, authenticated;

commit;
