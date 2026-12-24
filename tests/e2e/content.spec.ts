import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const PAGES = {
  '/': 'The waves never stop. Neither do we.',
  '/about': 'About Seawaves',
  '/workshops': 'Workshops',
  '/events': 'Events',
  '/teams': 'Teams & Seasons',
  '/contact': 'Contact us',
  '/privacy': 'Privacy notice',
};
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

for (const [path, heading] of Object.entries(PAGES)) {
  test(`${path} loads cleanly, passes axe and fits a 360px screen`, async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(`${message.text()} ${message.location().url}`);
    });
    page.on('pageerror', (error) => errors.push(error.message));

    await page.setViewportSize({ width: 360, height: 800 });
    const response = await page.goto(path, { waitUntil: 'networkidle' });
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test('Home sends a parent to programs or contact', async ({ page }) => {
  await page.goto('/');
  const hero = page.locator('main header');
  await expect(hero.getByRole('link', { name: 'See programs' })).toHaveAttribute('href', '/programs');
  await expect(hero.getByRole('link', { name: 'Contact us' })).toHaveAttribute('href', '/contact');
  await hero.getByRole('link', { name: 'See programs' }).click();
  await expect(page).toHaveURL(/\/programs$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Programs');
});

test('the hero waves settle within 5 seconds, and stay still with reduced motion', async ({ page }) => {
  const waves = () => page.locator('main header svg path').evaluateAll((paths) =>
    paths.flatMap((path) => path.getAnimations().map((a) => Number(a.effect?.getComputedTiming().endTime))));

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  expect(await waves()).toEqual([]);

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const endTimes = await waves();
  expect(endTimes).toHaveLength(3);
  for (const end of endTimes) expect(end).toBeLessThanOrEqual(5000);
});

test('the privacy notice states its version and the 2-year limit', async ({ page }) => {
  await page.goto('/privacy');
  await expect(page.getByText('Version 2026-12-v1')).toBeVisible();
  await expect(page.getByText('2 years after the program ends')).toBeVisible();
});
