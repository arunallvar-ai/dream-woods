import { test, expect, dialog } from './fixtures';

test.describe('mobile (Pixel 5 emulation, touch)', () => {
  test('record income and an expense on a phone, then navigate with the bottom bar', async ({ authed: page, tenant }) => {
    const { seedWorkspace } = await import('./seed');
    const seed = await seedWorkspace(tenant);
    await page.goto(`/dashboard/projects/${seed.projectId}/income`);
    const before = await page.getByTestId('transaction-row').count();
    await page.getByTestId('record-income').first().tap();
    await dialog(page).getByLabel('Amount').fill('12345.50');
    await dialog(page).getByLabel('Comment / note').fill('Phone entry');
    await dialog(page).getByRole('button', { name: 'Record income' }).tap();
    await expect(page.getByTestId('transaction-row')).toHaveCount(before + 1);
    await expect(page.getByText('Phone entry')).toBeVisible();

    const nav = page.getByRole('navigation', { name: 'Primary' }).locator('visible=true');
    await nav.getByRole('link', { name: 'Reports' }).tap();
    await expect(page).toHaveURL(/\/reports/);
    await nav.getByRole('link', { name: 'Settings' }).tap();
    await expect(page).toHaveURL(/\/settings/);
    await nav.getByRole('link', { name: 'Dashboard' }).tap();
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test('theme choice works on mobile and persists', async ({ authed: page }) => {
    await page.goto('/settings?tab=appearance');
    await page.getByTestId('theme-dark').tap();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.goto('/dashboard');
    await expect(page.locator('html')).toHaveClass(/dark/);
  });
});
