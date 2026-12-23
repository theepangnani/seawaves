import { expect, test } from '@playwright/test';

test('the styleguide is not served in production', async ({ request }) => {
  expect((await request.get('/styleguide')).status()).toBe(404);
});

test('a signed-out visitor to an unknown page and to /admin gets the same 404', async ({ page }) => {
  for (const path of ['/no-such-page', '/admin']) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');
    await expect(page.getByRole('navigation', { name: 'Admin' })).toHaveCount(0);
  }
});

test('the phone menu opens, and Escape closes it and returns focus', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/no-such-page');
  const menu = page.getByRole('button', { name: 'Menu' });
  await menu.click();
  await expect(page.getByRole('link', { name: 'Teams & Seasons' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('link', { name: 'Teams & Seasons' })).toBeHidden();
  await expect(menu).toBeFocused();
});
