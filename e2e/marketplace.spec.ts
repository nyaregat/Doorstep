import { expect, test } from '@playwright/test';

test.describe('Doorstep marketplace discovery & profile flows', () => {
  test('homepage search and category tiles navigate to filtered browse results', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });

    await page.goto('/');
    await page.getByLabel('What service do you need?').fill('Plumbing');
    await page.getByLabel('Your location').fill('Kalimoni');
    await page.getByRole('button', { name: 'Search' }).click();

    await expect(page).toHaveURL(/\/browse\?q=Plumbing&location=Kalimoni/);
    await expect(page.getByRole('heading', { name: 'Browse local professionals across Kenya' })).toBeVisible({ timeout: 15000 });

    await page.goto('/');
    for (const [label, expected] of [
      ['Plumbing', '/browse?category=Plumbing'],
      ['Electrical', '/browse?category=Electrical'],
      ['Carpentry', '/browse?category=Carpentry'],
      ['Masonry', '/browse?category=Masonry'],
      ['Cleaning', '/browse?category=Cleaning'],
      ['Moving', '/browse?category=Moving'],
      ['Gardening', '/browse?category=Gardening'],
      ['General help', '/browse?category=General+help'],
    ]) {
      await expect(page.locator('#explore').getByRole('link', { name: new RegExp(label, 'i') }).first()).toHaveAttribute(
        'href',
        expected,
      );
    }
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', /Doorstep Kenya/i);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /hero-main\.jpg/);
    expect(errors).toEqual([]);
  });

  test('sample provider URLs redirect to the live marketplace directory', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });

    await page.goto('/providers/sample-0-0');
    await expect(page).toHaveURL(/\/browse$/);
    await expect(page.getByRole('heading', { name: 'Browse local professionals across Kenya' })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('mobile navigation, mobile filter drawer, and secondary routes render cleanly', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/browse');
    await page.getByRole('button', { name: /Filter & Sort/i }).click();
    await expect(page.getByRole('dialog', { name: 'Filter services' })).toBeVisible();
    await page.getByRole('button', { name: 'Close filters' }).click();

    const menuButton = page.getByRole('button', { name: 'Open navigation menu' });
    await menuButton.click();
    const mobileMenu = page.getByRole('dialog', { name: 'Mobile menu' });
    await expect(mobileMenu).toBeVisible();
    await expect(page.getByRole('button', { name: 'Close navigation menu' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(mobileMenu).toBeHidden();
    await expect(menuButton).toBeFocused();

    await menuButton.click();
    await expect(mobileMenu).toBeVisible();
    await page.getByRole('button', { name: 'Close navigation menu' }).click();
    await expect(mobileMenu).toBeHidden();

    for (const route of ['/terms', '/privacy', '/report', '/dashboard', '/login', '/register']) {
      const response = await page.goto(route);
      expect(response?.status()).toBeLessThan(400);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
    }
    expect(errors).toEqual([]);
  });
});
