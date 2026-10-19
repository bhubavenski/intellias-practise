import { chromium, type FullConfig } from '@playwright/test';

/**
 * Opens the pages once before the tests. On its first visit, a fresh Vite dev server bundles the
 * dependencies it hadn't seen and reloads the page, which would break the first test that hits it.
 */
export default async function warmUpDevServer(config: FullConfig) {
  const { baseURL } = config.projects[0].use;
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ baseURL });
    for (const path of ['/', '/register', '/profile', '/posts/new']) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
    }
  } finally {
    await browser.close();
  }
}
