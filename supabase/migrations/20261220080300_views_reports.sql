-- Derived financials. Every number is computed from active records — there are no
-- independently editable summary columns that could drift from the transaction history.

create view public.project_financials with (security_invoker = true) as
select
  p.id                                         as project_id,
  p.workspace_id,
  p.client_id,
  p.name                                       as project_name,
  p.status,
  p.project_type_id,
  pt.name                                      as project_type_name,
  c.name                                       as client_name,
  p.created_at,
  p.proposal_paise,
  p.finalised_base_paise,
  p.gst_enabled,
  p.gst_rate_bps,
  p.finalised_gst_paise,
  (p.finalised_base_paise + p.finalised_gst_paise)                              as finalised_total_paise,
  coalesce(aw.base, 0)::bigint                                                  as additional_base_paise,
  coalesce(aw.gst, 0)::bigint                                                   as additional_gst_paise,
  coalesce(aw.cnt, 0)::integer                                                  as additional_count,
  (p.finalised_base_paise + p.finalised_gst_paise + coalesce(aw.base, 0) + coalesce(aw.gst, 0))::bigint as total_value_paise,
  coalesce(t.income, 0)::bigint                                                 as income_paise,
  coalesce(t.expense, 0)::bigint                                                as expense_paise,
  greatest(p.updated_at, aw.last_at, t.last_at)                                 as last_activity_at
from public.projects p
join public.clients c on c.id = p.client_id
left join public.project_types pt on pt.id = p.project_type_id
left join lateral (
  select sum(a.base_paise) as base, sum(a.gst_paise) as gst, count(*) as cnt, max(a.updated_at) as last_at
  from public.additional_work a where a.project_id = p.id and a.deleted_at is null
) aw on true
left join lateral (
  select sum(x.amount_paise) filter (where x.kind = 'income')  as income,
         sum(x.amount_paise) filter (where x.kind = 'expense') as expense,
         max(x.updated_at) as last_at
  from public.transactions x where x.project_id = p.id and x.voided_at is null
) t on true;
grant select on public.project_financials to authenticated;

create or replace function public.dashboard_totals() returns table (
  active_projects integer, total_clients integer, income_paise bigint, expense_paise bigint
) language sql stable security invoker set search_path = '' as $$
  select
    (select count(*)::integer from public.projects where status = 'active'),
    (select count(*)::integer from public.clients where archived_at is null),
    coalesce((select sum(amount_paise) from public.transactions where kind = 'income'  and voided_at is null), 0)::bigint,
    coalesce((select sum(amount_paise) from public.transactions where kind = 'expense' and voided_at is null), 0)::bigint
$$;
grant execute on function public.dashboard_totals() to authenticated;
revoke execute on function public.dashboard_totals() from public, anon;

-- Project-wise report with optional filters. Income/expense are limited to the date range;
-- the project value is the current valuation (valuation has no date dimension).
create or replace function public.report_project_summary(
  p_from date default null, p_to date default null,
  p_client_id uuid default null, p_project_id uuid default null
) returns table (
  project_id uuid, project_name text, client_id uuid, client_name text, project_type_name text, status text,
  total_value_paise bigint, income_paise bigint, expense_paise bigint
) language sql stable security invoker set search_path = '' as $$
  select f.project_id, f.project_name, f.client_id, f.client_name, f.project_type_name, f.status, f.total_value_paise,
         coalesce(sum(t.amount_paise) filter (where t.kind = 'income'), 0)::bigint,
         coalesce(sum(t.amount_paise) filter (where t.kind = 'expense'), 0)::bigint
  from public.project_financials f
  left join public.transactions t
    on t.project_id = f.project_id and t.voided_at is null
   and (p_from is null or t.paid_on >= p_from) and (p_to is null or t.paid_on <= p_to)
  where (p_client_id is null or f.client_id = p_client_id)
    and (p_project_id is null or f.project_id = p_project_id)
  group by f.project_id, f.project_name, f.client_id, f.client_name, f.project_type_name, f.status, f.total_value_paise
  order by f.project_name
$$;
grant execute on function public.report_project_summary(date, date, uuid, uuid) to authenticated;
revoke execute on function public.report_project_summary(date, date, uuid, uuid) from public, anon;

-- Income vs expense per month for the Reports chart (filters as above).
create or replace function public.report_monthly(
  p_from date default null, p_to date default null,
  p_client_id uuid default null, p_project_id uuid default null
) returns table (month date, income_paise bigint, expense_paise bigint)
language sql stable security invoker set search_path = '' as $$
  select date_trunc('month', t.paid_on)::date,
         coalesce(sum(t.amount_paise) filter (where t.kind = 'income'), 0)::bigint,
         coalesce(sum(t.amount_paise) filter (where t.kind = 'expense'), 0)::bigint
  from public.transactions t
  where t.voided_at is null
    and (p_from is null or t.paid_on >= p_from) and (p_to is null or t.paid_on <= p_to)
    and (p_client_id is null or t.client_id = p_client_id)
    and (p_project_id is null or t.project_id = p_project_id)
  group by 1 order by 1
$$;
grant execute on function public.report_monthly(date, date, uuid, uuid) to authenticated;
revoke execute on function public.report_monthly(date, date, uuid, uuid) from public, anon;
