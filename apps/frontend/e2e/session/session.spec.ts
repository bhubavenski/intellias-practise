import { createSignedInUser, fakeApi, refreshTokenCookie } from '../support/api';
import { open } from '../support/open';
import { expect, test } from '../support/test';

test.describe('Session', () => {
  test.describe('signed out', () => {
    test('the navbar offers "Sign in" and "Join the community", without an avatar', async ({
      page,
      navbar,
    }) => {
      await open(page, '/');

      await expect(navbar.signInLink).toBeVisible();
      await expect(navbar.joinLink).toBeVisible();
      await expect(navbar.profileLink).toBeHidden();
      await expect(navbar.logOutButton).toBeHidden();
    });
  });

  test.describe('signed in', () => {
    test('the navbar shows the avatar and "Log out" instead', async ({ page, navbar }) => {
      await createSignedInUser(page);

      await open(page, '/');

      await expect(navbar.logOutButton).toBeVisible();
      await expect(navbar.profileLink).toHaveAttribute('href', '/profile');
      await expect(navbar.signInLink).toBeHidden();
      await expect(navbar.joinLink).toBeHidden();
    });

    test('stays signed in after a reload, from the refresh token cookie', async ({
      page,
      navbar,
    }) => {
      await createSignedInUser(page);
      await open(page, '/');
      await expect(navbar.logOutButton).toBeVisible();

      await page.reload();

      await expect(navbar.logOutButton).toBeVisible();
    });

    test('renders the same HTML on the server and in the browser', async ({ page, navbar }) => {
      const errors: string[] = [];
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      page.on('pageerror', (error) => errors.push(error.message));
      await createSignedInUser(page);

      await open(page, '/');

      await expect(navbar.logOutButton).toBeVisible();
      expect(errors.filter((error) => /hydrat/i.test(error))).toEqual([]);
    });
  });

  test.describe('log out', () => {
    test('signs out and clears the refresh token cookie', async ({ page, navbar }) => {
      await createSignedInUser(page);
      await open(page, '/');

      await navbar.logOutButton.click();

      await expect(navbar.signInLink).toBeVisible();
      await expect(navbar.profileLink).toBeHidden();
      expect(await refreshTokenCookie(page)).toBeUndefined();
    });

    test('stays signed out after a reload', async ({ page, navbar }) => {
      await createSignedInUser(page);
      await open(page, '/');
      await navbar.logOutButton.click();
      await expect(navbar.signInLink).toBeVisible();

      await page.reload();

      await expect(navbar.signInLink).toBeVisible();
      await expect(navbar.logOutButton).toBeHidden();
    });

    test('stays signed in and shows an error when the request fails', async ({
      page,
      navbar,
    }) => {
      await createSignedInUser(page);
      await open(page, '/');
      await fakeApi(page, '/signout', 'network-error');

      await navbar.logOutButton.click();

      await expect(page.getByRole('alert')).toHaveText(
        "Can't reach the server. Check your connection."
      );
      await expect(navbar.logOutButton).toBeEnabled();
      await expect(navbar.profileLink).toBeVisible();
    });
  });
});
