import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { diagramSvg } from '../selectors.js';

const { projects } = JSON.parse(
  readFileSync(new URL('../../../content/site-content.json', import.meta.url), 'utf8'),
);

for (const { id } of projects.filter((p) => p.caseStudy.architecture)) {
  test(`${id}: "For engineers" draws the architecture diagram`, async ({ page }) => {
    await page.goto(`/projects/${id}`);
    await expect(diagramSvg(page)).toHaveCount(0);
    await page.getByRole('button', { name: 'For engineers' }).click();
    await expect(diagramSvg(page)).toBeVisible({ timeout: 20_000 });
  });
}

test('the "For engineers" choice survives a reload', async ({ page }) => {
  await page.goto('/projects/paper-podcasts');
  const detail = page.getByRole('heading', { level: 2, name: "How it's built" });
  await expect(detail).toBeHidden();
  await page.getByRole('button', { name: 'For engineers' }).click();
  await expect(detail).toBeVisible();
  await page.reload();
  await expect(detail).toBeVisible();
});
