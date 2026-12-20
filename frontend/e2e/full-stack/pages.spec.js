import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';

const { profile } = JSON.parse(
  readFileSync(new URL('../../../content/site-content.json', import.meta.url), 'utf8'),
);

test('the hidden /about page lands on the home page', async ({ page }) => {
  await page.goto('/about');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(profile.claim);
  await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'About' })).toHaveCount(0);
});

test('a section link in the header works from another page', async ({ page }) => {
  await page.goto('/privacy-policy');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Experience' }).click();
  await expect(page).toHaveURL(/\/#experience$/);
  await expect(page.getByRole('heading', { level: 2, name: 'Experience' })).toBeInViewport();
});
