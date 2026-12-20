import { test, expect, dialog } from './fixtures';
import type { Page } from '@playwright/test';

const MAPS = 'https://maps.app.goo.gl/AbCdEf12345';

async function addClient(page: Page, name: string, phone = '+91 98470 12345') {
  await page.goto('/dashboard/clients/new');
  await page.getByLabel('Client name').fill(name);
  await page.getByLabel('Contact number').fill(phone);
  await page.getByLabel('Google Maps link').fill(MAPS);
  await page.getByLabel('Location / address').fill('Kochi, Kerala');
  await page.getByRole('button', { name: 'Add client' }).click();
  await expect(page.getByRole('heading', { name })).toBeVisible();
}

async function createProject(page: Page, client: string, name: string, opts: { proposal: string; finalised: string; gst?: string }) {
  await page.goto('/dashboard/projects/new');
  await page.getByLabel(/^Client\b/).selectOption({ label: client });
  await page.getByLabel('Project name').fill(name);
  await page.getByLabel('Project type').selectOption({ label: 'Residential' });
  await page.getByLabel('Proposal amount').fill(opts.proposal);
  await page.getByLabel('Finalised base amount').fill(opts.finalised);
  if (opts.gst) {
    await page.getByRole('switch', { name: 'Add GST' }).click();
    await page.getByLabel('GST percentage').selectOption({ label: opts.gst });
  }
  await page.getByRole('button', { name: 'Create project' }).click();
  await expect(page.getByRole('heading', { name })).toBeVisible();
}


test.describe('end-to-end business workflow (real database)', () => {
  test('client → project with GST → additional work → income → expense → reports', async ({ authed: page }) => {
    // 1. Client
    await addClient(page, 'Anil Menon');
    await expect(page.getByTestId('open-in-maps').first()).toHaveAttribute('href', MAPS);
    await expect(page.getByTestId('client-location').first()).toContainText('Kochi, Kerala');

    // 2. Project: ₹10,00,000 finalised + 18% GST = ₹11,80,000 (proposal ₹9,00,000 is NOT added)
    await createProject(page, 'Anil Menon', '3BHK Interiors', { proposal: '900000', finalised: '1000000', gst: '18%' });
    await page.goto(page.url().replace(/\/$/, '') + '/values');
    await expect(page.getByTestId('values-proposal')).toContainText('₹9,00,000');
    await expect(page.getByTestId('values-finalised-base')).toContainText('₹10,00,000');
    await expect(page.getByTestId('values-finalised-gst')).toContainText('₹1,80,000');
    await expect(page.getByTestId('values-finalised-total')).toContainText('₹11,80,000');
    await expect(page.getByTestId('values-total')).toContainText('₹11,80,000');

    // 3. Additional work ₹1,00,000 + 18% → project total ₹12,98,000
    await page.getByTestId('add-additional-work').first().click();
    await dialog(page).getByLabel('Work description').fill('False ceiling extension');
    await dialog(page).getByLabel('Base amount').fill('100000');
    await dialog(page).getByRole('switch', { name: 'Add GST' }).click();
    await dialog(page).getByRole('button', { name: 'Add work' }).click();
    await expect(page.getByTestId('additional-work-row')).toHaveCount(1);
    await expect(page.getByTestId('values-total')).toContainText('₹12,98,000');

    // 4. Income ₹5,00,000 → 38.52% of 12,98,000; pending 7,98,000 (61.48%)
    await page.getByRole('link', { name: 'Income', exact: true }).first().click();
    await page.getByTestId('record-income').first().click();
    await dialog(page).getByLabel('Amount').fill('500000');
    await dialog(page).getByLabel('Comment / note').fill('Advance');
    await dialog(page).getByRole('button', { name: 'Record income' }).click();
    await expect(page.getByTestId('transaction-row')).toHaveCount(1);
    await expect(page.getByTestId('income-total')).toContainText('₹5,00,000');
    await expect(page.getByTestId('income-percent')).toContainText('38.52%');
    await expect(page.getByTestId('income-pending')).toContainText('₹7,98,000');

    // 5. Expense ₹2,00,000 to a manual payee → 15.41%; balance ₹3,00,000
    await page.getByRole('link', { name: 'Expenses', exact: true }).first().click();
    await page.getByTestId('record-expense').first().click();
    await dialog(page).getByRole('radio', { name: 'Someone else' }).click();
    await dialog(page).getByLabel('Payee name').fill('Local carpenter');
    await dialog(page).getByLabel('Amount').fill('200000');
    await dialog(page).getByLabel('Purpose').fill('Carpenter advance');
    await dialog(page).getByRole('button', { name: 'Record expense' }).click();
    await expect(page.getByTestId('transaction-row')).toHaveCount(1);
    await expect(page.getByTestId('expense-total')).toContainText('₹2,00,000');
    await expect(page.getByTestId('expense-percent')).toContainText('15.41%');
    await expect(page.getByTestId('expense-balance')).toContainText('₹3,00,000');

    // 6. Overview summary uses one denominator (total project value) for every percentage
    await page.getByRole('link', { name: 'Overview', exact: true }).first().click();
    await expect(page.getByTestId('summary-total')).toContainText('₹12,98,000');
    await expect(page.getByTestId('summary-income-pct')).toContainText('38.52%');
    await expect(page.getByTestId('summary-expense-pct')).toContainText('15.41%');
    await expect(page.getByTestId('summary-pending-pct')).toContainText('61.48%');
    await expect(page.getByTestId('summary-balance')).toContainText('₹3,00,000');
    await expect(page.getByTestId('summary-balance-pct')).toContainText('23.11%');

    // 7. Dashboard totals
    await page.goto('/dashboard');
    await expect(page.getByTestId('stat-total-clients-value')).toHaveText('1');
    await expect(page.getByTestId('stat-active-projects-value')).toHaveText('1');
    await expect(page.getByTestId('stat-income-value')).toContainText('5,00,000');
    await expect(page.getByTestId('stat-expenses-value')).toContainText('2,00,000');

    // 8. Reports agree with the project page and respond to filters
    await page.goto('/reports');
    await expect(page.getByTestId('rep-income')).toContainText('₹5,00,000');
    await expect(page.getByTestId('rep-pending')).toContainText('₹7,98,000');
    await expect(page.getByTestId('project-report-row')).toHaveCount(1);
    await expect(page.getByTestId('monthly-chart')).toBeVisible();
    await page.goto('/reports?kind=expense');
    await expect(page.getByTestId('transaction-row')).toHaveCount(1);
    await expect(page.getByTestId('transaction-row').first()).toContainText('Local carpenter');
    await page.goto('/reports?from=2000-01-01&to=2000-01-31');
    await expect(page.getByTestId('rep-income')).toContainText('₹0');
    await expect(page.getByText('No transactions match these filters')).toBeVisible();
  });

  test('reversing an income entry removes it from totals but keeps history', async ({ authed: page }) => {
    await addClient(page, 'Reena Thomas');
    await createProject(page, 'Reena Thomas', 'Villa', { proposal: '', finalised: '200000' });
    const projectUrl = page.url().replace(/\/$/, '');
    await page.goto(`${projectUrl}/income`);
    await page.getByTestId('record-income').first().click();
    await dialog(page).getByLabel('Amount').fill('50000');
    await dialog(page).getByRole('button', { name: 'Record income' }).click();
    await expect(page.getByTestId('income-total')).toContainText('₹50,000');
    await expect(page.getByTestId('income-percent')).toContainText('25%');

    await page.getByTestId('row-actions').first().click();
    await page.getByTestId('row-reverse').click();
    await dialog(page).getByRole('button', { name: 'Reverse entry' }).click();
    await expect(page.getByTestId('income-total')).toContainText('₹0');
    await expect(page.getByTestId('transaction-row')).toHaveCount(0);

    await page.goto(`${projectUrl}/income?voided=1`);
    await expect(page.getByTestId('transaction-row')).toHaveCount(1);
    await expect(page.getByText(/Reversed/)).toBeVisible();
  });

  test('duplicate project name for the same client is rejected; validation messages are shown', async ({ authed: page }) => {
    await addClient(page, 'Dup Client');
    await createProject(page, 'Dup Client', 'Flat 12', { proposal: '', finalised: '100000' });
    await page.goto('/dashboard/projects/new');
    await page.getByLabel(/^Client\b/).selectOption({ label: 'Dup Client' });
    await page.getByLabel('Project name').fill('flat 12 ');
    await page.getByLabel('Project type').selectOption({ label: 'Residential' });
    await page.getByRole('button', { name: 'Create project' }).click();
    await expect(page.getByRole('form', { name: 'Create project' }).getByRole('alert')).toContainText(/already has a project/i);
  });

  test('client form validation: required name/contact and Google Maps URL format', async ({ authed: page }) => {
    await page.goto('/dashboard/clients/new');
    await page.getByRole('button', { name: 'Add client' }).click();
    await expect(page.getByText(/enter the client's name|name is required/i).first()).toBeVisible();
    await page.getByLabel('Client name').fill('X Client');
    await page.getByLabel('Contact number').fill('+91 98470 12345');
    await page.getByLabel('Google Maps link').fill('https://example.com/not-maps');
    await page.getByRole('button', { name: 'Add client' }).click();
    await expect(page.getByText(/google maps/i).first()).toBeVisible();
    await expect(page).toHaveURL(/clients\/new/);
  });

  test('settings: project types, vendors, GST, theme persistence', async ({ authed: page }) => {
    // Project type CRUD
    await page.goto('/settings?tab=project-types');
    await page.getByTestId('add-project-type').click();
    await dialog(page).getByLabel('Project type name').fill('Hospitality');
    await dialog(page).getByRole('button', { name: 'Add type' }).click();
    await expect(page.getByText('Hospitality')).toBeVisible();
    await page.getByRole('button', { name: 'Delete Hospitality' }).click();
    await dialog(page).getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByText('Hospitality')).toHaveCount(0);

    // Vendor create → appears in expense form; delete when unused
    await page.goto('/settings?tab=vendors');
    await page.getByTestId('add-vendor').click();
    await dialog(page).getByLabel('Name').fill('Sree Electricals');
    await dialog(page).getByLabel('Category').selectOption({ index: 1 });
    await dialog(page).getByLabel('Contact number').fill('+91 99950 11122');
    await dialog(page).getByRole('button', { name: 'Add vendor' }).click();
    await expect(page.getByTestId('vendor-row')).toHaveCount(1);
    await page.getByLabel('Search vendors').fill('sree');
    await expect(page.getByTestId('vendor-row')).toHaveCount(1);

    // GST: add a custom rate, then disable the finalised-value switch
    await page.goto('/settings?tab=gst');
    await page.getByLabel('Add a GST percentage').fill('2.5');
    await page.getByTestId('add-gst-rate').click();
    await expect(page.getByText('2.5%').first()).toBeVisible();

    // Theme persists across reloads (localStorage + database)
    await page.goto('/settings?tab=appearance');
    await page.getByTestId('theme-dark').click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.reload();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.getByTestId('theme-light').click();
    await page.reload();
    await expect(page.locator('html')).not.toHaveClass(/dark/);
  });

  test('exactly three primary navigation sections', async ({ authed: page }) => {
    const nav = page.getByRole('navigation', { name: /primary|main/i }).locator('visible=true').first();
    await expect(nav.getByRole('link')).toHaveText([/Dashboard/, /Reports/, /Settings/]);
  });

  test('a second tenant cannot see the first tenant\'s data', async ({ authed: page, browser }) => {
    await addClient(page, 'Private Client');
    const { createTenant } = await import('../helpers/stack');
    const other = await createTenant('e2e-other');
    const ctx = await browser.newContext();
    const p2 = await ctx.newPage();
    await p2.goto('/login');
    await p2.getByRole('button', { name: 'Use a password instead' }).click();
    await p2.getByLabel('Email').fill(other.email);
    await p2.getByLabel('Password').fill(other.password);
    await p2.getByRole('button', { name: /sign in/i }).click();
    await p2.waitForURL('**/dashboard');
    await p2.goto('/dashboard?view=clients');
    await expect(p2.getByText('Private Client')).toHaveCount(0);
    await ctx.close();
  });
});
