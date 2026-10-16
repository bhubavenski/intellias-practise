import type { Page } from '@playwright/test';

/**
 * Opens a page and waits for React to take it over. The pages are rendered on the server, so a click
 * before hydration would act on plain HTML, e.g. submit a form as a page load.
 */
export async function open(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState('networkidle');
}
