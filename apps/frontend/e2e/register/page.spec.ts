import { open } from '../support/open';
import { expect, test } from '../support/test';

test.describe('Register page', () => {
  test.describe('navigation', () => {
    test('opens on Sign up', async ({ page, registerPage }) => {
      await registerPage.goto();

      await expect(page).toHaveTitle('Sign up or log in · Library Community');
      await expect(registerPage.tab('Sign up')).toHaveAttribute('aria-selected', 'true');
      await expect(registerPage.heading).toHaveText('Start your library');
      await expect(registerPage.signUpButton).toBeVisible();
    });

    test('opens on Log in when the address has ?tab=login', async ({ registerPage }) => {
      await registerPage.goto('/register?tab=login');

      await expect(registerPage.tab('Log in')).toHaveAttribute('aria-selected', 'true');
      await expect(registerPage.heading).toHaveText('Welcome back, reader');
      await expect(registerPage.logInButton).toBeVisible();
    });

    test('"Sign in" on the landing page opens Log in', async ({ page, registerPage }) => {
      await open(page, '/');
      await page.getByRole('link', { name: 'Sign in' }).click();

      await expect(page).toHaveURL('/register?tab=login');
      await expect(registerPage.tab('Log in')).toHaveAttribute('aria-selected', 'true');
    });

    test('"Join the community" on the landing page opens Sign up', async ({
      page,
      registerPage,
    }) => {
      await open(page, '/');
      await page.getByRole('link', { name: 'Join the community' }).first().click();

      await expect(page).toHaveURL('/register');
      await expect(registerPage.tab('Sign up')).toHaveAttribute('aria-selected', 'true');
    });

    test('the logo leads back to the landing page', async ({ page, registerPage }) => {
      await registerPage.goto();

      await page.getByRole('link', { name: 'Library Community home' }).click();

      await expect(page).toHaveURL('/');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        'Read, note, and discuss all in one place'
      );
    });
  });

  test.describe('tabs', () => {
    test('a click switches between Sign up and Log in, and the address stays the same', async ({
      page,
      registerPage,
    }) => {
      await registerPage.goto();

      await registerPage.tab('Log in').click();
      await expect(registerPage.heading).toHaveText('Welcome back, reader');
      await expect(registerPage.logInButton).toBeVisible();
      await expect(registerPage.signUpButton).toBeHidden();

      await registerPage.tab('Sign up').click();
      await expect(registerPage.heading).toHaveText('Start your library');
      await expect(registerPage.signUpButton).toBeVisible();

      await expect(page).toHaveURL('/register');
    });

    test('moves between the tabs with the arrow keys, Home and End', async ({
      page,
      registerPage,
    }) => {
      await registerPage.goto();
      await registerPage.tab('Sign up').focus();

      await page.keyboard.press('ArrowRight');
      await expect(registerPage.tab('Log in')).toBeFocused();
      await expect(registerPage.tab('Log in')).toHaveAttribute('aria-selected', 'true');
      await expect(registerPage.heading).toHaveText('Welcome back, reader');

      await page.keyboard.press('ArrowRight');
      await expect(registerPage.tab('Sign up')).toBeFocused();
      await expect(registerPage.tab('Sign up')).toHaveAttribute('aria-selected', 'true');

      await page.keyboard.press('ArrowLeft');
      await expect(registerPage.tab('Log in')).toBeFocused();

      await page.keyboard.press('Home');
      await expect(registerPage.tab('Sign up')).toBeFocused();

      await page.keyboard.press('End');
      await expect(registerPage.tab('Log in')).toBeFocused();
    });

    test('the Tab key focuses the selected tab, then the form', async ({
      page,
      registerPage,
    }) => {
      await registerPage.goto();
      await page.getByRole('link', { name: 'Library Community home' }).focus();

      await page.keyboard.press('Tab');
      await expect(registerPage.tab('Sign up')).toBeFocused();

      await page.keyboard.press('Tab');
      await expect(registerPage.name).toBeFocused();
    });

    test('labels each panel with its tab', async ({ page, registerPage }) => {
      await registerPage.goto();

      await expect(page.getByRole('tabpanel', { name: 'Sign up' })).toBeVisible();
      await registerPage.tab('Log in').click();
      await expect(page.getByRole('tabpanel', { name: 'Log in' })).toBeVisible();
    });

    test('switching tabs clears what was typed and the errors', async ({ registerPage }) => {
      await registerPage.goto();
      await registerPage.signUpButton.click();
      await expect(registerPage.name).toHaveAccessibleDescription('Enter a name');
      await registerPage.password.fill('typed on Sign up');

      await registerPage.tab('Log in').click();
      await expect(registerPage.name).toHaveValue('');
      await expect(registerPage.password).toHaveValue('');
      await expect(registerPage.name).toHaveAccessibleDescription('');

      await registerPage.tab('Sign up').click();
      await expect(registerPage.password).toHaveValue('');
      await expect(registerPage.name).toHaveAccessibleDescription('Up to 50 letters, without spaces.');
    });
  });

  test.describe('layout', () => {
    test('fills the whole window, with the illustration next to the form on a wide screen', async ({
      page,
      registerPage,
    }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await registerPage.goto();

      const main = await page.getByRole('main').boundingBox();
      expect(main).toMatchObject({ x: 0, y: 0, width: 1280 });
      expect(main!.height).toBeGreaterThanOrEqual(800);

      await expect(registerPage.showcase).toBeVisible();
      await expect(registerPage.showcase).toContainText('Read together, learn deeper');
      const showcase = await registerPage.showcase.boundingBox();
      const form = await registerPage.signUpButton.boundingBox();
      expect(showcase!.x + showcase!.width).toBeLessThanOrEqual(form!.x);
    });

    test('on a mobile screen, shows only the form and doesn’t overflow sideways', async ({
      page,
      registerPage,
    }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await registerPage.goto();

      await expect(registerPage.showcase).toBeHidden();
      await expect(registerPage.signUpButton).toBeVisible();
      const scrollsSideways = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(scrollsSideways).toBe(false);
    });
  });
});
