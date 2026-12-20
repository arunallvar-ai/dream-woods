# Database schema & security

Migrations live in `supabase/migrations/` (Supabase-CLI compatible, applied in order).

| Migration | Content |
|---|---|
| `…080000_core_schema.sql` | Tables, constraints, indexes |
| `…080100_functions_triggers.sql` | `touch_row`, `guard_immutable`, `transactions_derive`, `stamp_creator`, `audit_row`, `handle_new_user`, `is_workspace_member`, `bootstrap_workspace` |
| `…080200_rls_grants.sql` | Row Level Security policies and explicit grants |
| `…080300_views_reports.sql` | `project_financials` view, `dashboard_totals`, `report_project_summary`, `report_monthly` |

## Tables (13)
`workspaces`, `profiles`, `workspace_members`, `user_preferences`, `workspace_settings`, `project_types`, `gst_rates`,
`clients`, `vendors`, `projects`, `additional_work`, `transactions`, `audit_logs`.

Key rules enforced **in the database** (not just the UI):
- All money columns are `bigint` paise with range checks; GST rate is `integer` basis points.
- `projects.finalised_gst_paise`, `additional_work.gst_paise/total_paise` are **generated columns**: `(base × bps + 5000) / 10000` (round half up). The rate used is stored on each record (snapshot) so later Settings changes never rewrite history.
- Unique project name **per client** (case/whitespace-insensitive).
- Composite foreign keys `(id, workspace_id)` make cross-workspace links structurally impossible.
- Expense: exactly one of `vendor_id` / `payee_name`, plus a required purpose. Income: neither.
- `guard_immutable` blocks changing ownership/identity columns (workspace, client of a project, kind of a transaction…).
- Financial history is **never hard-deleted**: `transactions` are *voided* (`voided_at`, `void_reason`), `additional_work` is soft-deleted (`deleted_at`). The `authenticated` role has no DELETE grant on them. Clients, vendors, project types, GST rates and projects can be deleted only while unreferenced (FK `RESTRICT`); otherwise the app offers archive.
- `audit_logs` is filled by a trigger on 8 tables (who, when, table, row, action, old/new JSON). Users can read their workspace's log; nobody can modify it.

## Row Level Security
RLS is enabled on every table (checked by `pnpm check:migrations`). Policies call `public.is_workspace_member(workspace_id)`
(`SECURITY DEFINER`, `search_path = ''`). Anonymous users have no table access. `bootstrap_workspace` is executable by `service_role` only.
`pnpm test:integration` proves isolation with two real users against real Postgres/Auth/PostgREST (see docs/TESTING.md).

## Derived reporting
`project_financials` (`security_invoker`) returns per-project value components, income and expense (excluding voided rows).
`dashboard_totals()`, `report_project_summary(from,to,client,project)` and `report_monthly(...)` are `SECURITY INVOKER` RPCs, so RLS still applies.
