-- Keep cumulative counts separate from the existing deletion records.
create table public.account_withdrawal_reason_counts (
  reason text primary key check (reason in (
    'less_use', 'recording_difficulty', 'missing_feature',
    'another_service', 'privacy', 'other'
  )),
  response_count bigint not null check (response_count > 0)
);

alter table public.account_withdrawal_reason_counts enable row level security;
revoke all on table public.account_withdrawal_reason_counts from public, anon, authenticated, service_role;
grant select, insert, update on table public.account_withdrawal_reason_counts to service_role;

create function public.increment_account_withdrawal_reason(p_reason text)
returns void
language sql
set search_path = ''
as $$
  insert into public.account_withdrawal_reason_counts as counts (reason, response_count)
  values (p_reason, 1)
  on conflict (reason) do update set response_count = counts.response_count + 1;
$$;

revoke all on function public.increment_account_withdrawal_reason(text) from public, anon, authenticated;
grant execute on function public.increment_account_withdrawal_reason(text) to service_role;
