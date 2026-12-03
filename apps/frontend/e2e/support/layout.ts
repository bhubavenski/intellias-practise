import { expect, type Page } from '@playwright/test';

/**
 * Fails when the page is wider than the window, so that it scrolls sideways: something sticks out,
 * e.g. a long word that doesn't wrap. The message names the innermost elements that stick out.
 */
export async function expectNoHorizontalOverflow(page: Page) {
  const { pageWidth, windowWidth, stickingOut } = await page.evaluate(() => {
    const root = document.documentElement;
    const isOutside = (element: Element) =>
      element.getBoundingClientRect().right > root.clientWidth + 0.5;
    const outside = [...document.body.querySelectorAll('*')].filter(isOutside);
    const innermost = outside.filter((element) => ![...element.children].some(isOutside));

    return {
      pageWidth: root.scrollWidth,
      windowWidth: root.clientWidth,
      stickingOut: innermost.slice(0, 5).map(describe),
    };

    function describe(element: Element) {
      const text = element.textContent?.trim().slice(0, 30) ?? '';
      return `<${element.tagName.toLowerCase()}> "${text}"`;
    }
  });

  expect(pageWidth, `the page is wider than the window; sticking out: ${stickingOut.join(', ')}`).toBe(
    windowWidth
  );
}
