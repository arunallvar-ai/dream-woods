-- Triggers: timestamps/versioning, integrity guards, audit trail, profile bootstrap.

create or replace function public.touch_row() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  if tg_table_name <> 'profiles' then
    new.row_version := old.row_version + 1;
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['profiles','workspace_settings','project_types','gst_rates','clients','vendors','projects','additional_work','transactions']
  loop
    execute format('create trigger %I before update on public.%I for each row execute function public.touch_row()', t || '_touch', t);
  end loop;
end $$;

-- workspace_id is immutable everywhere; some other columns are immutable per table.
create or replace function public.guard_immutable() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.workspace_id is distinct from old.workspace_id then
    raise exception 'workspace_id is immutable' using errcode = '23514';
  end if;
  -- NB: PL/pgSQL does not short-circuit, so column references stay inside per-table branches.
  if tg_table_name = 'projects' then
    if new.client_id is distinct from old.client_id then
      raise exception 'a project cannot be moved to another client' using errcode = '23514';
    end if;
  elsif tg_table_name = 'additional_work' then
    if new.project_id is distinct from old.project_id then
      raise exception 'additional work cannot be moved to another project' using errcode = '23514';
    end if;
    if old.deleted_at is not null then
      raise exception 'a deleted additional-work entry cannot be modified' using errcode = '23514';
    end if;
  elsif tg_table_name = 'transactions' then
    if new.kind is distinct from old.kind then
      raise exception 'transaction kind is immutable' using errcode = '23514';
    end if;
    if old.voided_at is not null then
      raise exception 'a voided transaction cannot be modified' using errcode = '23514';
    end if;
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['project_types','gst_rates','clients','vendors','projects','additional_work','transactions','workspace_settings']
  loop
    execute format('create trigger %I before update on public.%I for each row execute function public.guard_immutable()', t || '_guard', t);
  end loop;
end $$;

-- A transaction's client always follows its project; cross-workspace links are impossible
-- (composite foreign keys) and a vendor can only be attached to expenses.
create or replace function public.transactions_derive() returns trigger
language plpgsql set search_path = '' as $$
declare p_client uuid;
begin
  select client_id into p_client from public.projects where id = new.project_id and workspace_id = new.workspace_id;
  if p_client is null then
    raise exception 'project not found in this workspace' using errcode = '23503';
  end if;
  new.client_id := p_client;
  if new.payee_name is not null then new.payee_name := nullif(btrim(new.payee_name), ''); end if;
  return new;
end $$;
create trigger transactions_derive before insert or update on public.transactions
  for each row execute function public.transactions_derive();

-- Stamp the acting user on inserts that did not set it (server-side, not spoofable by the UI).
create or replace function public.stamp_creator() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.created_by := coalesce((select auth.uid()), new.created_by);
  return new;
end $$;
do $$
declare t text;
begin
  foreach t in array array['clients','vendors','projects','additional_work','transactions']
  loop
    execute format('create trigger %I before insert on public.%I for each row execute function public.stamp_creator()', t || '_creator', t);
  end loop;
end $$;

-- Audit trail
create or replace function public.audit_row() returns trigger
language plpgsql security definer set search_path = '' as $$
declare ws uuid; rid uuid;
begin
  if tg_op = 'DELETE' then ws := old.workspace_id; rid := old.id; else ws := new.workspace_id; rid := new.id; end if;
  insert into public.audit_logs (workspace_id, actor_id, table_name, record_id, action, old_data, new_data)
  values (ws, (select auth.uid()), tg_table_name, rid, tg_op,
          case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end,
          case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end);
  return null;
end $$;
revoke all on function public.audit_row() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['workspace_settings','project_types','gst_rates','clients','vendors','projects','additional_work','transactions']
  loop
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function public.audit_row()', t || '_audit', t);
  end loop;
end $$;

-- Profile row for every new auth user.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  insert into public.user_preferences (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;
revoke all on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Membership check used by every RLS policy. SECURITY DEFINER so policies on
-- workspace_members cannot recurse; it only ever answers for the calling user.
create or replace function public.is_workspace_member(ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.workspace_members m
    where m.workspace_id = ws and m.user_id = (select auth.uid())
  )
$$;
revoke all on function public.is_workspace_member(uuid) from public, anon;
grant execute on function public.is_workspace_member(uuid) to authenticated;

-- Creates a workspace with its owner and sensible *configuration* defaults
-- (GST slabs, project types from the product spec). service_role only.
create or replace function public.bootstrap_workspace(p_name text, p_owner uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare ws uuid;
begin
  insert into public.workspaces (name) values (p_name) returning id into ws;
  insert into public.workspace_members (workspace_id, user_id, role) values (ws, p_owner, 'owner');
  insert into public.workspace_settings (workspace_id) values (ws);
  insert into public.gst_rates (workspace_id, label, rate_bps, is_default) values
    (ws, '5%', 500, false), (ws, '12%', 1200, false), (ws, '18%', 1800, true), (ws, '28%', 2800, false);
  insert into public.project_types (workspace_id, name) values
    (ws, 'Residential'), (ws, 'Commercial'), (ws, 'Office'), (ws, 'Apartment'), (ws, 'Villa'), (ws, 'Renovation');
  return ws;
end $$;
revoke all on function public.bootstrap_workspace(text, uuid) from public, anon, authenticated;
grant execute on function public.bootstrap_workspace(text, uuid) to service_role;
