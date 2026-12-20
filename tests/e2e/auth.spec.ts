import { test, expect, signIn } from './fixtures';

test.describe('authentication & route protection', () => {
  for (const path of ['/dashboard', '/reports', '/settings', '/dashboard/clients/new']) {
    test(`anonymous visitor to ${path} is sent to login`, async ({ page }) => {
      await page.goto(path);
      await expect(page).toHaveURL(/\/login\?next=/);
      await expect(page.getByRole('button', { name: /sign in/i })).toBeVisible();
    });
  }

  test('wrong password shows a clear error and does not sign in', async ({ page, tenant }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(tenant.email);
    await page.getByLabel('Password').fill('definitely-wrong-password');
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page.getByText('Incorrect email or password.')).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test('empty form shows validation messages', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page.getByText(/enter your email/i)).toBeVisible();
  });

  test('sign in → dashboard → sign out → protected again', async ({ page, tenant }) => {
    await signIn(page, tenant);
    await expect(page.getByTestId('welcome')).toBeVisible();
    await page.locator('[data-testid=account-menu]:visible').click();
    await page.getByTestId('sign-out').click();
    await expect(page).toHaveURL(/\/login/);
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login/);
  });

  test('a signed-in user is redirected away from /login', async ({ authed }) => {
    await authed.goto('/login');
    await expect(authed).toHaveURL(/\/dashboard/);
  });
});
