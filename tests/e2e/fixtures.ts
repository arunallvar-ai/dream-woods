import { test as base, expect, type Page } from '@playwright/test';
import { adminClient, createTenant, type TestTenant } from '../helpers/stack';

export async function signIn(page: Page, t: Pick<TestTenant, 'email' | 'password'>) {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Use a password instead' }).click();
  await page.getByLabel('Email').fill(t.email);
  await page.getByLabel('Password').fill(t.password);
  await page.getByRole('button', { name: /sign in/i }).click();
  await page.waitForURL('**/dashboard');
}

/** A real one-time sign-in token for an existing user (what the emailed link / code carries). */
export async function issueSignInToken(email: string) {
  const { data, error } = await adminClient().auth.admin.generateLink({ type: 'magiclink', email });
  if (error || !data.properties) throw new Error(`generateLink failed: ${error?.message}`);
  return { tokenHash: data.properties.hashed_token, code: data.properties.email_otp };
}

/** Every test gets its own workspace (real auth user + bootstrap_workspace), so tests never interfere. */
export const test = base.extend<{ tenant: TestTenant; authed: Page }>({
  tenant: async ({}, use) => {
    await use(await createTenant('e2e'));
  },
  authed: async ({ page, tenant }, use) => {
    await signIn(page, tenant);
    await use(page);
  },
});
export { expect };

/** The currently open modal: a form dialog or a confirmation (alert) dialog. */
export const dialog = (page: Page) => page.locator('[role=dialog]:visible, [role=alertdialog]:visible').last();
