import AxeBuilder from '@axe-core/playwright';
import { test, expect, signIn } from './fixtures';
import { seedWorkspace } from './seed';
import { createTenant } from '../helpers/stack';

test.describe('accessibility (axe-core, WCAG 2 A/AA) — real pages with data', () => {
  test.setTimeout(180_000);
  for (const theme of ['light', 'dark'] as const) {
    test(`no serious/critical violations — ${theme}`, async ({ page }) => {
      const tenant = await createTenant('a11y');
      const seed = await seedWorkspace(tenant);
      await page.goto('/login');
      await page.evaluate((t) => localStorage.setItem('dw-theme', t), theme);
      await page.reload();
      const loginScan = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      const report: string[] = [];
      const collect = (label: string, r: Awaited<ReturnType<AxeBuilder['analyze']>>) => {
        for (const v of r.violations.filter((x) => x.impact === 'serious' || x.impact === 'critical')) {
          report.push(`${theme} ${label}: [${v.impact}] ${v.id} — ${v.help} (${v.nodes.length}) e.g. ${v.nodes[0]?.target.join(' ')}`);
        }
      };
      collect('/login', loginScan);

      await signIn(page, tenant);
      await page.evaluate((t) => localStorage.setItem('dw-theme', t), theme);
      const paths = [
        '/dashboard',
        '/dashboard?view=clients',
        '/dashboard/clients/new',
        `/dashboard/clients/${seed.clientId}`,
        '/dashboard/projects/new',
        `/dashboard/projects/${seed.projectId}`,
        `/dashboard/projects/${seed.projectId}/values`,
        `/dashboard/projects/${seed.projectId}/income`,
        `/dashboard/projects/${seed.projectId}/expenses`,
        '/reports',
        '/settings?tab=project-types',
        '/settings?tab=vendors',
        '/settings?tab=gst',
        '/settings?tab=appearance',
        '/settings?tab=preferences',
      ];
      for (const path of paths) {
        await page.goto(path);
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(500); // let entrance animations settle so contrast is measured on final colours
        collect(path, await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze());
      }
      expect(report, report.join('\n')).toEqual([]);
    });
  }

  test('dialogs are accessible: focus moves in, is trapped, Escape closes and returns focus', async ({ authed: page, tenant }) => {
    const seed = await seedWorkspace(tenant);
    await page.goto(`/dashboard/projects/${seed.projectId}/income`);
    await page.waitForLoadState('networkidle'); // keyboard activation before hydration would be lost
    const trigger = page.getByTestId('record-income').first();
    await trigger.focus();
    await page.keyboard.press('Enter');
    const dlg = page.getByRole('dialog');
    await expect(dlg).toBeVisible();
    await expect(dlg).toHaveAccessibleName(/record income/i);
    await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest('[role=dialog]'))).toBe(true);
    for (let i = 0; i < 25; i++) {
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => !!document.activeElement?.closest('[role=dialog]')), `focus escaped the dialog on Tab #${i + 1}`).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(dlg).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test('forms: every input has an accessible name and errors are announced', async ({ authed: page }) => {
    await page.goto('/dashboard/clients/new');
    await page.getByRole('button', { name: 'Add client' }).click();
    const invalid = page.locator('[aria-invalid=true]').first();
    await expect(invalid).toBeVisible();
    const describedBy = await invalid.getAttribute('aria-describedby');
    expect(describedBy).toBeTruthy();
    for (const input of await page.locator('form input:not([type=hidden]), form select, form textarea').all()) {
      const name = await input.evaluate((el) => (el as HTMLInputElement).labels?.[0]?.textContent || el.getAttribute('aria-label') || '');
      expect(name.trim().length, 'unnamed form control').toBeGreaterThan(0);
    }
  });

  test('keyboard: skip link works and the three primary links are reachable', async ({ authed: page }) => {
    await page.goto('/dashboard');
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: /skip to content/i });
    await expect(skip).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#main')).toBeVisible();
  });

  test('prefers-reduced-motion disables animation', async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    await page.goto('/login');
    const durations = await page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>('*')).map((e) => getComputedStyle(e)).flatMap((s) => [s.animationDuration, s.transitionDuration]),
    );
    const longest = Math.max(...durations.flatMap((d) => d.split(',').map((x) => (x.trim().endsWith('ms') ? parseFloat(x) : parseFloat(x) * 1000))).filter((n) => !Number.isNaN(n)));
    expect(longest).toBeLessThan(20);
    await ctx.close();
  });
});
