import type { Page } from '@playwright/test';
import { open } from '../support/open';
import { expect, test } from '../support/test';

test.describe('Tab icon', () => {
  test('links an SVG icon that the server serves', async ({ page }) => {
    await open(page, '/');

    const icon = await fetchLinkedIcon(page, 'link[rel="icon"][type="image/svg+xml"]');

    expect(icon.status()).toBe(200);
    expect(icon.headers()['content-type']).toContain('image/svg+xml');
  });

  test('links an .ico icon that the server serves, for browsers without SVG icons', async ({
    page,
  }) => {
    await open(page, '/');

    const icon = await fetchLinkedIcon(page, 'link[rel="icon"][href$=".ico"]');

    expect(icon.status()).toBe(200);
    expect(icon.headers()['content-type']).toMatch(/^image\//);
  });
});

async function fetchLinkedIcon(page: Page, linkSelector: string) {
  const iconPath = await page.locator(linkSelector).getAttribute('href');
  return page.request.get(iconPath ?? '');
}
