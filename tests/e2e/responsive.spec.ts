import { test, expect, signIn } from './fixtures';
import { seedWorkspace } from './seed';
import { createTenant } from '../helpers/stack';
import type { Page } from '@playwright/test';

const WIDTHS = [320, 360, 390, 430, 768, 1024, 1440];
const heights = (w: number) => (w < 768 ? 800 : 900);

async function overflow(page: Page) {
  return page.evaluate(() => {
    const de = document.documentElement;
    const offenders: string[] = [];
    if (de.scrollWidth > window.innerWidth + 1) {
      for (const el of Array.from(document.body.querySelectorAll<HTMLElement>('*'))) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.right > window.innerWidth + 1 && getComputedStyle(el).position !== 'fixed') {
          // ignore children of an intentionally horizontally-scrollable region
          let p = el.parentElement;
          let scrollable = false;
          while (p) {
            const ox = getComputedStyle(p).overflowX;
            if (ox === 'auto' || ox === 'scroll' || ox === 'hidden') {
              scrollable = true;
              break;
            }
            p = p.parentElement;
          }
          if (!scrollable) offenders.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 60)}`);
        }
      }
    }
    return { scrollWidth: de.scrollWidth, innerWidth: window.innerWidth, offenders: offenders.slice(0, 5) };
  });
}

test.describe('responsive layout (320 → 1440px), light and dark', () => {
  test.setTimeout(240_000);
  for (const theme of ['light', 'dark'] as const) {
    test(`no horizontal overflow on any screen — ${theme}`, async ({ page }) => {
      const tenant = await createTenant('resp');
      const seed = await seedWorkspace(tenant);
      await signIn(page, tenant);
      await page.evaluate((t) => localStorage.setItem('dw-theme', t), theme);
      const pages = [
        '/dashboard',
        '/dashboard?view=clients',
        '/dashboard?view=projects',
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
      const failures: string[] = [];
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: heights(w) });
        for (const path of pages) {
          await page.goto(path);
          await page.waitForLoadState('networkidle');
          await expect(page.locator('html')).toHaveClass(theme === 'dark' ? /dark/ : /^(?!.*dark)/);
          const o = await overflow(page);
          if (o.scrollWidth > o.innerWidth + 1) failures.push(`${theme} ${w}px ${path}: scrollWidth ${o.scrollWidth} > ${o.innerWidth}; offenders: ${o.offenders.join(' | ')}`);
        }
      }
      expect(failures, failures.join('\n')).toEqual([]);
    });
  }

  test('navigation: bottom bar on phones, sidebar from tablet up; always exactly 3 sections', async ({ page }) => {
    const tenant = await createTenant('nav');
    await signIn(page, tenant);
    for (const w of WIDTHS) {
      await page.setViewportSize({ width: w, height: heights(w) });
      await page.goto('/dashboard');
      const navs = page.getByRole('navigation', { name: 'Primary' });
      const visible = navs.locator('visible=true');
      await expect(visible).toHaveCount(1);
      await expect(visible.getByRole('link')).toHaveText([/Dashboard/, /Reports/, /Settings/]);
      const box = await visible.boundingBox();
      if (w < 768) {
        expect(box!.y + box!.height, `bottom nav pinned at ${w}px`).toBeGreaterThan(heights(w) - 2);
        for (const l of await visible.getByRole('link').all()) expect((await l.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      } else {
        // desktop: the primary nav sits in the left rail (inside the first 96px), never along the bottom
        expect(box!.x + box!.width, `sidebar at ${w}px`).toBeLessThanOrEqual(100);
        expect(box!.y, `sidebar top at ${w}px`).toBeLessThan(200);
      }
    }
  });

  test('forms and dialogs fit the smallest phone (320px) and the zoom is not locked', async ({ page }) => {
    const tenant = await createTenant('dlg');
    const seed = await seedWorkspace(tenant);
    await signIn(page, tenant);
    await page.setViewportSize({ width: 320, height: 640 });

    const viewport = await page.locator('meta[name=viewport]').getAttribute('content');
    expect(viewport).not.toMatch(/user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0)?\b/);

    await page.goto(`/dashboard/projects/${seed.projectId}/expenses`);
    await page.getByTestId('record-expense').first().click();
    const dlg = page.getByRole('dialog');
    await expect(dlg).toBeVisible();
    // the sheet slides in: wait until it has settled inside the viewport
    await expect.poll(async () => { const r = (await dlg.boundingBox())!; return r.y + r.height; }, { timeout: 3000 }).toBeLessThanOrEqual(640.5);
    const b = (await dlg.boundingBox())!;
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(320.5);
    // the submit button must be reachable without leaving the dialog
    const submit = dlg.getByRole('button', { name: 'Record expense' });
    await submit.scrollIntoViewIfNeeded();
    await expect(submit).toBeInViewport();
    expect((await overflow(page)).scrollWidth).toBeLessThanOrEqual(321);
    await page.keyboard.press('Escape');
    await expect(dlg).toBeHidden();
  });
});
