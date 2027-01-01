-- Cached vectors and one explanation per recent shelf. Owner can read their result. Only the server handles vectors and writes.
create table public.quote_vectors (
  quote_id uuid primary key references public.book_quotes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  version text not null,
  embedding real[] not null check (cardinality(embedding) = 256)
);
create table public.quote_connections (
  user_id uuid primary key references auth.users(id) on delete cascade,
  version text not null,
  first_id uuid not null references public.book_quotes(id) on delete cascade,
  second_id uuid not null references public.book_quotes(id) on delete cascade,
  reason text,
  check (first_id <> second_id)
);
alter table public.quote_vectors enable row level security;
alter table public.quote_connections enable row level security;
revoke all on public.quote_vectors, public.quote_connections from anon, authenticated, public;
grant select, insert, update, delete on public.quote_vectors, public.quote_connections to service_role;

grant select on public.quote_connections to authenticated;
create policy "own quote connection" on public.quote_connections for select to authenticated
using (user_id = (select auth.uid()));

do $$
declare
  t text;
begin
  foreach t in array array['quote_vectors', 'quote_connections'] loop
    execute format(
      'create trigger zz_block_demo_writes
       before insert or update or delete on public.%I
       for each statement execute function public.block_demo_writes()', t
    );
  end loop;
end;
$$;

create function public.invalidate_quote_connection() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.quote_vectors where quote_id = old.id;
  delete from public.quote_connections where user_id = old.user_id;
  return new;
end;
$$;
revoke all on function public.invalidate_quote_connection() from public, anon, authenticated;
create trigger invalidate_quote_connection after update of text, isbn, user_id on public.book_quotes
for each row execute function public.invalidate_quote_connection();

-- Carry fractional cents so a short explanation doesn't cost a full cent in the budget.
alter table public.ai_usage_logs add column quote_cost_cents numeric(12,6)
  check (quote_cost_cents >= 0);
alter table public.ai_usage_logs drop constraint ai_usage_logs_feature_check;
alter table public.ai_usage_logs add constraint ai_usage_logs_feature_check
  check (feature in ('taste_analysis','compatibility','autobiography','quote_link'));

-- Keep the existing KST limit and reservation lock. Include quote calls in the shared budget.
create or replace function reserve_ai_usage(
  p_feature text,
  p_budget_cents integer default null
)
returns table(allowed boolean, remaining integer, usage_id uuid)
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_user uuid := auth.uid();
  v_used int;
  v_new_id uuid;
  v_spent_cents numeric;
  v_monthly_limit constant int := 3;
  v_start_of_month timestamptz :=
    date_trunc('month', now() at time zone 'Asia/Seoul')
    at time zone 'Asia/Seoul';
begin
  if v_user is null then
    return query select false, 0, null::uuid;
    return;
  end if;

  if p_feature not in ('taste_analysis', 'compatibility', 'autobiography', 'quote_link') then
    raise exception 'Unsupported AI usage feature'
      using errcode = '22023';
  end if;

  if p_budget_cents is not null then
    select coalesce(sum(cost_in_cents), 0) into v_spent_cents
    from (
      select cost_in_cents from taste_analyses where created_at >= v_start_of_month
      union all
      select cost_in_cents from compatibility_analyses where created_at >= v_start_of_month
      union all
      select cost_in_cents from reading_autobiographies where created_at >= v_start_of_month
      union all
      select quote_cost_cents from ai_usage_logs
      where feature = 'quote_link' and created_at >= v_start_of_month
    ) spend;

    if v_spent_cents >= p_budget_cents then
      return query select false, 0, null::uuid;
      return;
    end if;
  end if;

  perform pg_advisory_xact_lock(
    hashtext(v_user::text || ':' || p_feature)::bigint
  );

  select count(*)
    into v_used
    from ai_usage_logs
   where user_id = v_user
     and feature = p_feature
     and created_at >= v_start_of_month;

  if v_used >= v_monthly_limit then
    return query select false, 0, null::uuid;
    return;
  end if;

  insert into ai_usage_logs (user_id, feature)
  values (v_user, p_feature)
  returning id into v_new_id;

  return query
    select true, v_monthly_limit - (v_used + 1), v_new_id;
end;
$function$;

revoke all on function reserve_ai_usage(text, integer) from public;
grant execute on function reserve_ai_usage(text, integer) to authenticated;
