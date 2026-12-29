-- Preserve counts from the original survey as separate legacy categories.
alter table public.account_withdrawal_reason_counts
  drop constraint account_withdrawal_reason_counts_reason_check,
  add constraint account_withdrawal_reason_counts_reason_check check (reason in (
    'less_use', 'recording_difficulty', 'missing_feature',
    'technical_issues', 'another_reading_service', 'other',
    'another_service', 'privacy'
  ));

-- Ignore retired responses from an older page left open during deployment.
create or replace function public.increment_account_withdrawal_reason(p_reason text)
returns void
language sql
set search_path = ''
as $$
  insert into public.account_withdrawal_reason_counts as counts (reason, response_count)
  select p_reason, 1
  where p_reason is distinct from 'another_service'
    and p_reason is distinct from 'privacy'
  on conflict (reason) do update set response_count = counts.response_count + 1;
$$;
