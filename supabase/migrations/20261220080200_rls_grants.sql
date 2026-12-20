-- Row Level Security + explicit grants. Nothing is exposed to `anon`.

alter table public.workspaces          enable row level security;
alter table public.profiles            enable row level security;
alter table public.workspace_members   enable row level security;
alter table public.user_preferences    enable row level security;
alter table public.workspace_settings  enable row level security;
alter table public.project_types       enable row level security;
alter table public.gst_rates           enable row level security;
alter table public.clients             enable row level security;
alter table public.vendors             enable row level security;
alter table public.projects            enable row level security;
alter table public.additional_work     enable row level security;
alter table public.transactions        enable row level security;
alter table public.audit_logs          enable row level security;

revoke all on all tables in schema public from anon;
revoke all on all tables in schema public from authenticated;

-- workspaces / membership (read-only for members; managed by service role)
grant select on public.workspaces, public.workspace_members to authenticated;
create policy workspaces_select on public.workspaces for select to authenticated
  using ((select public.is_workspace_member(id)));
create policy members_select on public.workspace_members for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_workspace_member(workspace_id)));

-- profiles
grant select, update (full_name) on public.profiles to authenticated;
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or exists (
    select 1 from public.workspace_members a join public.workspace_members b on a.workspace_id = b.workspace_id
    where a.user_id = (select auth.uid()) and b.user_id = profiles.id));
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- preferences
grant select, insert, update on public.user_preferences to authenticated;
create policy prefs_select on public.user_preferences for select to authenticated using (user_id = (select auth.uid()));
create policy prefs_insert on public.user_preferences for insert to authenticated with check (user_id = (select auth.uid()));
create policy prefs_update on public.user_preferences for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- workspace-scoped tables
do $$
declare t text;
begin
  foreach t in array array['workspace_settings','project_types','gst_rates','clients','vendors','projects','additional_work','transactions']
  loop
    execute format('create policy %I on public.%I for select to authenticated using ((select public.is_workspace_member(workspace_id)))', t || '_select', t);
    execute format('create policy %I on public.%I for insert to authenticated with check ((select public.is_workspace_member(workspace_id)))', t || '_insert', t);
    execute format('create policy %I on public.%I for update to authenticated using ((select public.is_workspace_member(workspace_id))) with check ((select public.is_workspace_member(workspace_id)))', t || '_update', t);
  end loop;
end $$;

grant select, update on public.workspace_settings to authenticated;
grant select, insert, update, delete on public.project_types, public.gst_rates, public.clients, public.vendors, public.projects to authenticated;
-- Financial history is never physically deleted by the application: additional work is
-- soft-deleted and transactions are voided. No DELETE privilege is granted on them.
grant select, insert, update on public.additional_work, public.transactions to authenticated;

do $$
declare t text;
begin
  foreach t in array array['project_types','gst_rates','clients','vendors','projects']
  loop
    execute format('create policy %I on public.%I for delete to authenticated using ((select public.is_workspace_member(workspace_id)))', t || '_delete', t);
  end loop;
end $$;

-- audit log: members can read their workspace's trail; nobody can write it directly
grant select on public.audit_logs to authenticated;
create policy audit_select on public.audit_logs for select to authenticated
  using ((select public.is_workspace_member(workspace_id)));
