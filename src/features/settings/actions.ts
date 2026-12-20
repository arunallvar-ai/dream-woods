'use server';
import { z } from 'zod';
import { fail, ok, parseInput, refreshApp, runAction } from '@/lib/actions/run';
import { gstRateSchema, projectTypeSchema, themeSchema, workspaceSettingsSchema, type ActionResult } from '@/lib/validations/schemas';
import { formatRateBps } from '@/lib/financial/gst';
import {
  createGstRate, createProjectType, deleteGstRate, deleteProjectType, renameProjectType, restoreProjectType, saveTheme,
  setDefaultGstRate, setGstRateActive, updateWorkspaceSettings,
} from '@/services/settings';

const guid = z.guid();
const envelope = z.object({ id: z.guid(), version: z.number().int().positive() });

export async function createProjectTypeAction(input: unknown): Promise<ActionResult> {
  return runAction(async (ctx) => {
    const p = parseInput(projectTypeSchema, input);
    if (!p.ok) return p.result;
    await createProjectType(ctx.db, ctx.workspaceId, p.data.name);
    refreshApp();
    return ok(undefined, 'Project type added');
  });
}

export async function renameProjectTypeAction(input: unknown, env: unknown): Promise<ActionResult> {
  return runAction(async (ctx) => {
    const e = envelope.safeParse(env);
    if (!e.success) return fail('Invalid request.');
    const p = parseInput(projectTypeSchema, input);
    if (!p.ok) return p.result;
    await renameProjectType(ctx.db, e.data.id, p.data.name, e.data.version);
    refreshApp();
    return ok(undefined, 'Project type updated');
  });
}

export async function deleteProjectTypeAction(id: string): Promise<ActionResult<{ outcome: 'deleted' | 'archived' }>> {
  return runAction(async (ctx) => {
    const g = guid.safeParse(id);
    if (!g.success) return fail('Invalid request.');
    const outcome = await deleteProjectType(ctx.db, g.data);
    refreshApp();
    return ok({ outcome }, outcome === 'deleted' ? 'Project type deleted' : 'Project type is in use, so it was archived instead');
  });
}

export async function restoreProjectTypeAction(id: string): Promise<ActionResult> {
  return runAction(async (ctx) => {
    const g = guid.safeParse(id);
    if (!g.success) return fail('Invalid request.');
    await restoreProjectType(ctx.db, g.data);
    refreshApp();
    return ok(undefined, 'Project type restored');
  });
}

export async function createGstRateAction(input: unknown): Promise<ActionResult> {
  return runAction(async (ctx) => {
    const p = parseInput(gstRateSchema, input);
    if (!p.ok) return p.result;
    await createGstRate(ctx.db, ctx.workspaceId, p.data.percent, formatRateBps(p.data.percent));
    refreshApp();
    return ok(undefined, 'GST percentage added');
  });
}

export async function setGstRateActiveAction(id: string, active: boolean): Promise<ActionResult> {
  return runAction(async (ctx) => {
    const g = guid.safeParse(id);
    if (!g.success) return fail('Invalid request.');
    await setGstRateActive(ctx.db, g.data, active);
    refreshApp();
    return ok(undefined, active ? 'GST percentage enabled' : 'GST percentage disabled');
  });
}

export async function setDefaultGstRateAction(id: string): Promise<ActionResult> {
  return runAction(async (ctx) => {
    const g = guid.safeParse(id);
    if (!g.success) return fail('Invalid request.');
    await setDefaultGstRate(ctx.db, g.data);
    refreshApp();
    return ok(undefined, 'Default GST percentage updated');
  });
}

export async function deleteGstRateAction(id: string): Promise<ActionResult> {
  return runAction(async (ctx) => {
    const g = guid.safeParse(id);
    if (!g.success) return fail('Invalid request.');
    await deleteGstRate(ctx.db, g.data);
    refreshApp();
    return ok(undefined, 'GST percentage removed');
  });
}

export async function updateWorkspaceSettingsAction(input: unknown): Promise<ActionResult> {
  return runAction(async (ctx) => {
    const p = parseInput(workspaceSettingsSchema, input);
    if (!p.ok) return p.result;
    await updateWorkspaceSettings(ctx.db, ctx.workspaceId, p.data);
    refreshApp();
    return ok(undefined, 'Settings saved');
  });
}

export async function saveThemeAction(input: unknown): Promise<ActionResult> {
  return runAction(async (ctx) => {
    const p = parseInput(themeSchema, input);
    if (!p.ok) return p.result;
    await saveTheme(ctx.db, ctx.userId, p.data.theme);
    return ok();
  });
}
