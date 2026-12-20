import { test as base, expect, type Page } from '@playwright/test';
import { createTenant, type TestTenant } from '../helpers/stack';

export async function signIn(page: Page, t: Pick<TestTenant, 'email' | 'password'>) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(t.email);
  await page.getByLabel('Password').fill(t.password);
  await page.getByRole('button', { name: /sign in/i }).click();
  await page.waitForURL('**/dashboard');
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
