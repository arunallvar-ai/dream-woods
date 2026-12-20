import { test, expect, signIn, issueSignInToken } from './fixtures';

test.describe('authentication & route protection', () => {
  for (const path of ['/dashboard', '/reports', '/settings', '/dashboard/clients/new']) {
    test(`anonymous visitor to ${path} is sent to login`, async ({ page }) => {
      await page.goto(path);
      await expect(page).toHaveURL(/\/login\?next=/);
      await expect(page.getByRole('button', { name: 'Email me a sign-in link' })).toBeVisible();
    });
  }

  test('wrong password shows a clear error and does not sign in', async ({ page, tenant }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: 'Use a password instead' }).click();
    await page.getByLabel('Email').fill(tenant.email);
    await page.getByLabel('Password').fill('definitely-wrong-password');
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page.getByText('Incorrect email or password.')).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test('empty form shows validation messages', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: 'Email me a sign-in link' }).click();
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

  test.describe('passwordless sign-in (emailed link / code)', () => {
    test('the emailed link signs the user in and lands on the page they asked for', async ({ page, tenant }) => {
      const { tokenHash } = await issueSignInToken(tenant.email);
      await page.goto(`/auth/callback?token_hash=${encodeURIComponent(tokenHash)}&type=magiclink&next=%2Freports`);
      await expect(page).toHaveURL(/\/reports/);
      await page.goto('/dashboard');
      await expect(page.getByTestId('welcome')).toBeVisible();
    });

    test('a used or invalid link sends the user back to login with an explanation', async ({ page, tenant }) => {
      const { tokenHash } = await issueSignInToken(tenant.email);
      await page.goto(`/auth/callback?token_hash=${encodeURIComponent(tokenHash)}&type=magiclink`);
      await expect(page).toHaveURL(/\/dashboard/);
      await page.context().clearCookies();
      await page.goto(`/auth/callback?token_hash=${encodeURIComponent(tokenHash)}&type=magiclink`);
      await expect(page).toHaveURL(/\/login\?error=link/);
      await expect(page.locator('main').getByRole('alert')).toContainText('invalid or has expired');
      await page.goto('/auth/callback?code=not-a-real-code');
      await expect(page).toHaveURL(/\/login\?error=link/);
    });

    test('the callback never redirects off-site', async ({ page, tenant }) => {
      const { tokenHash } = await issueSignInToken(tenant.email);
      await page.goto(`/auth/callback?token_hash=${encodeURIComponent(tokenHash)}&type=magiclink&next=${encodeURIComponent('https://evil.example/x')}`);
      await expect(page).toHaveURL(/\/dashboard/);
      expect(new URL(page.url()).origin).not.toContain('evil');
    });

    test('entering the emailed code signs in; a wrong code is rejected', async ({ page, tenant }) => {
      const { code } = await issueSignInToken(tenant.email);
      await page.goto('/login');
      await page.getByLabel('Email').fill(tenant.email);
      await page.getByRole('button', { name: 'I already have a code' }).click();
      await page.getByLabel('Sign-in code').fill('000000');
      await page.getByRole('button', { name: 'Verify code' }).click();
      await expect(page.locator('main').getByRole('alert')).toContainText('incorrect or has expired');
      await expect(page).toHaveURL(/\/login/);
      await page.getByLabel('Sign-in code').fill(code);
      await page.getByRole('button', { name: 'Verify code' }).click();
      await page.waitForURL('**/dashboard');
      await expect(page.getByTestId('welcome')).toBeVisible();
    });

    test('an email with no account is not told apart from one with an account', async ({ page }) => {
      await page.goto('/login');
      await page.getByLabel('Email').fill(`nobody-${Date.now()}@example.test`);
      await page.getByRole('button', { name: 'Email me a sign-in link' }).click();
      await expect(page.getByRole('status')).toContainText('If nobody-');
      await expect(page).toHaveURL(/\/login/);
    });
  });
});
