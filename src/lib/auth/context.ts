import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type { WorkspaceSettingsRow } from '@/types/db';

export interface AppContext {
  db: SupabaseClient;
  userId: string;
  email: string;
  fullName: string;
  workspaceId: string;
  workspaceName: string;
  role: 'owner' | 'admin' | 'member';
  settings: WorkspaceSettingsRow;
  theme: 'dark' | 'light' | 'system';
}

export type ContextResult =
  | { status: 'anonymous' }
  | { status: 'no-workspace'; email: string }
  | { status: 'ok'; ctx: AppContext };

/**
 * Resolves the signed-in user (verified with the auth server, not just decoded from the cookie)
 * and their workspace. Cached per request. Every database call made through `ctx.db` runs as the
 * user, so Row Level Security is the final authority.
 */
export const resolveContext = cache(async (): Promise<ContextResult> => {
  const db = await createSupabaseServerClient();
  const { data: auth } = await db.auth.getUser();
  const user = auth.user;
  if (!user) return { status: 'anonymous' };

  const membership = await db
    .from('workspace_members')
    .select('workspace_id, role, workspaces(name)')
    .eq('user_id', user.id)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();
  const m = membership.data as { workspace_id: string; role: AppContext['role']; workspaces: { name: string } | { name: string }[] | null } | null;
  if (!m) return { status: 'no-workspace', email: user.email ?? '' };

  const [settings, profile, prefs] = await Promise.all([
    db.from('workspace_settings').select('*').eq('workspace_id', m.workspace_id).maybeSingle(),
    db.from('profiles').select('full_name').eq('id', user.id).maybeSingle(),
    db.from('user_preferences').select('theme').eq('user_id', user.id).maybeSingle(),
  ]);
  const ws = Array.isArray(m.workspaces) ? m.workspaces[0] : m.workspaces;
  const theme = (prefs.data as { theme?: string } | null)?.theme;
  return {
    status: 'ok',
    ctx: {
      db,
      userId: user.id,
      email: user.email ?? '',
      fullName: (profile.data as { full_name?: string } | null)?.full_name || (user.email ?? 'there').split('@')[0] || 'there',
      workspaceId: m.workspace_id,
      workspaceName: ws?.name ?? 'Dream Woods',
      role: m.role,
      settings: (settings.data as WorkspaceSettingsRow | null) ?? {
        id: '', workspace_id: m.workspace_id, gst_on_finalised_enabled: true, gst_on_additional_work_enabled: true, require_client_contact: true, row_version: 1,
      },
      theme: theme === 'dark' || theme === 'light' ? theme : 'system',
    },
  };
});

/** For pages and actions that need an authenticated, workspace-bound user. */
export async function requireContext(): Promise<AppContext> {
  const r = await resolveContext();
  if (r.status === 'anonymous') redirect('/login');
  if (r.status === 'no-workspace') redirect('/no-access');
  return r.ctx;
}
