import { expect, test } from '../support/test';

/*
 * The page itself: how a user gets to it, the Sign up and Log in tabs, the fields they share and the
 * layout. What each form does when it's sent is in signup.spec.ts and login.spec.ts.
 */

test.describe('Getting to the page', () => {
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

  test('the logo leads to the home page', async ({ page, registerPage }) => {
    await registerPage.goto();

    await page.getByRole('link', { name: 'Library Community home' }).click();

    await expect(page).toHaveURL('/');
  });
});

test.describe('Tabs', () => {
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

  test('the arrow keys, Home and End move between the tabs, wrapping around', async ({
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

  test('Tab reaches only the selected tab, then goes on to the form', async ({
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

  test('the selected tab names its panel', async ({ page, registerPage }) => {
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
    await expect(registerPage.name).toHaveAccessibleDescription('Letters only, without spaces.');
  });
});

test.describe('Fields', () => {
  for (const tab of ['Sign up', 'Log in'] as const) {
    test(`${tab}: the eye button shows and hides the password`, async ({ registerPage }) => {
      await registerPage.goto();
      await registerPage.tab(tab).click();
      await registerPage.password.fill('secret-1');
      await expect(registerPage.password).toHaveAttribute('type', 'password');

      await registerPage.page.getByRole('button', { name: 'Show password' }).click();
      await expect(registerPage.password).toHaveAttribute('type', 'text');
      await expect(registerPage.password).toHaveValue('secret-1');

      await registerPage.page.getByRole('button', { name: 'Hide password' }).click();
      await expect(registerPage.password).toHaveAttribute('type', 'password');
    });
  }

  test('Sign up hints that the name takes letters only; Log in has no hint', async ({
    registerPage,
  }) => {
    await registerPage.goto();
    await expect(registerPage.name).toHaveAccessibleDescription('Letters only, without spaces.');
    await expect(registerPage.name).toHaveAttribute('placeholder', 'e.g. Ivan');
    await expect(registerPage.password).toHaveAttribute('placeholder', 'Choose a password');

    await registerPage.tab('Log in').click();
    await expect(registerPage.name).toHaveAccessibleDescription('');
    await expect(registerPage.name).toHaveAttribute('placeholder', 'Your name');
    await expect(registerPage.password).toHaveAttribute('placeholder', 'Your password');
  });

  test('tells password managers which fields are the user name and the password', async ({
    registerPage,
  }) => {
    await registerPage.goto();
    await expect(registerPage.name).toHaveAttribute('autocomplete', 'username');
    await expect(registerPage.password).toHaveAttribute('autocomplete', 'new-password');

    await registerPage.tab('Log in').click();
    await expect(registerPage.name).toHaveAttribute('autocomplete', 'username');
    await expect(registerPage.password).toHaveAttribute('autocomplete', 'current-password');
  });

  test('an invalid field is marked invalid and described by its error', async ({
    registerPage,
  }) => {
    await registerPage.goto();
    await expect(registerPage.name).not.toHaveAttribute('aria-invalid');

    await registerPage.signUpButton.click();

    await expect(registerPage.name).toHaveAttribute('aria-invalid', 'true');
    await expect(registerPage.name).toHaveAccessibleDescription('Enter a name');
    await expect(registerPage.password).toHaveAttribute('aria-invalid', 'true');
    await expect(registerPage.password).toHaveAccessibleDescription('Enter a password');
  });
});

test.describe('Layout', () => {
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

  test('shows only the form on a narrow screen, without scrolling sideways', async ({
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
