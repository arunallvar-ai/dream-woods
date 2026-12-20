'use server';
import { z } from 'zod';
import { fail, ok, parseInput, refreshApp, runAction } from '@/lib/actions/run';
import { additionalWorkSchema, projectSchema, type ActionResult } from '@/lib/validations/schemas';
import { createAdditionalWork, deleteAdditionalWork, updateAdditionalWork } from '@/services/additional-work';
import { createProject, deleteProject, updateProject } from '@/services/projects';

const envelope = z.object({ id: z.guid(), version: z.number().int().positive() });

/** Server-side enforcement of the workspace GST switches (UI hiding is not security). */
function gstAllowed(enabledSetting: boolean, gstEnabled: boolean): ActionResult<never> | null {
  return gstEnabled && !enabledSetting ? fail('GST is switched off for this in Settings.') : null;
}

export async function createProjectAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async (ctx) => {
    const p = parseInput(projectSchema, input);
    if (!p.ok) return p.result;
    const blocked = gstAllowed(ctx.settings.gst_on_finalised_enabled, p.data.gstEnabled);
    if (blocked) return blocked;
    const row = await createProject(ctx.db, ctx.workspaceId, p.data);
    refreshApp();
    return ok({ id: row.id }, 'Project created');
  });
}

export async function updateProjectAction(input: unknown, env: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async (ctx) => {
    const e = envelope.safeParse(env);
    if (!e.success) return fail('Invalid request.');
    const p = parseInput(projectSchema, input);
    if (!p.ok) return p.result;
    const blocked = gstAllowed(ctx.settings.gst_on_finalised_enabled, p.data.gstEnabled);
    if (blocked) return blocked;
    const row = await updateProject(ctx.db, e.data.id, p.data, e.data.version);
    refreshApp();
    return ok({ id: row.id }, 'Project updated');
  });
}

export async function deleteProjectAction(id: string): Promise<ActionResult> {
  return runAction(async (ctx) => {
    const e = z.guid().safeParse(id);
    if (!e.success) return fail('Invalid request.');
    await deleteProject(ctx.db, e.data);
    refreshApp();
    return ok(undefined, 'Project deleted');
  });
}

const projectId = z.guid();

export async function createAdditionalWorkAction(pid: string, input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async (ctx) => {
    const id = projectId.safeParse(pid);
    if (!id.success) return fail('Invalid request.');
    const p = parseInput(additionalWorkSchema, input);
    if (!p.ok) return p.result;
    const blocked = gstAllowed(ctx.settings.gst_on_additional_work_enabled, p.data.gstEnabled);
    if (blocked) return blocked;
    const row = await createAdditionalWork(ctx.db, ctx.workspaceId, id.data, p.data);
    refreshApp();
    return ok({ id: row.id }, 'Additional work added');
  });
}

export async function updateAdditionalWorkAction(input: unknown, env: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async (ctx) => {
    const e = envelope.safeParse(env);
    if (!e.success) return fail('Invalid request.');
    const p = parseInput(additionalWorkSchema, input);
    if (!p.ok) return p.result;
    const blocked = gstAllowed(ctx.settings.gst_on_additional_work_enabled, p.data.gstEnabled);
    if (blocked) return blocked;
    const row = await updateAdditionalWork(ctx.db, e.data.id, p.data, e.data.version);
    refreshApp();
    return ok({ id: row.id }, 'Additional work updated');
  });
}

export async function deleteAdditionalWorkAction(id: string): Promise<ActionResult> {
  return runAction(async (ctx) => {
    const e = z.guid().safeParse(id);
    if (!e.success) return fail('Invalid request.');
    await deleteAdditionalWork(ctx.db, e.data, ctx.userId);
    refreshApp();
    return ok(undefined, 'Additional work removed');
  });
}
