import { test, expect } from '@playwright/test';

const PHONE = { width: 412, height: 839 };
const scrollY = (page) => page.evaluate(() => window.scrollY);

test('clicking the name on a scrolled home page returns to the top', async ({ page }) => {
  await page.goto('/');
  // Web fonts reflow the text above the viewport and move scrollY off 800: scroll only once the fonts have settled.
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => window.scrollTo(0, 800));
  await expect.poll(() => scrollY(page)).toBe(800);
  await page.getByRole('link', { name: 'Frederik Heda' }).first().click();
  await expect.poll(() => scrollY(page)).toBe(0);
  expect(new URL(page.url()).pathname).toBe('/');
});

test.describe('on a phone', () => {
  test.use({ viewport: PHONE });

  test('a menu link closes the menu and scrolls to its section', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('navigation', { name: 'Mobile' }).getByRole('link', { name: 'Projects' }).click();
    await expect(page.getByRole('navigation', { name: 'Mobile' })).toBeHidden();
    await expect.poll(() => scrollY(page)).toBeGreaterThan(500);
    await expect(page.getByRole('heading', { name: 'Projects', level: 2 })).toBeInViewport();
  });
});
