import type { Locator } from '@playwright/test';
import {
  createSignedInUser,
  createUser,
  fakeApi,
  newUser,
  refreshTokenCookie,
  saveInterests,
  uniqueName,
} from '../support/api';
import { open } from '../support/open';
import { expect, test } from '../support/test';

async function expectInsideHorizontally(inner: Locator, outer: Locator) {
  const innerBox = (await inner.boundingBox())!;
  const outerBox = (await outer.boundingBox())!;
  expect(innerBox.x).toBeGreaterThanOrEqual(outerBox.x);
  expect(innerBox.x + innerBox.width).toBeLessThanOrEqual(outerBox.x + outerBox.width);
}

test.describe('Profile page', () => {
  test('sends a signed-out visitor to the Log in tab', async ({ page, profilePage, registerPage }) => {
    await profilePage.goto();

    await expect(page).toHaveURL('/register?tab=login');
    await expect(registerPage.tab('Log in')).toHaveAttribute('aria-selected', 'true');
  });

  test("shows the signed-in user's name", async ({ page, profilePage }) => {
    const user = await createSignedInUser(page);

    await profilePage.goto();

    await expect(page).toHaveTitle('Your profile · Library Community');
    await expect(profilePage.heading).toHaveText(`Signed in as ${user.name}`);
  });

  for (const { screen, width } of [
    { screen: 'a laptop', width: 1280 },
    { screen: 'a phone', width: 390 },
  ]) {
    test(`keeps a 40-letter name and the Log out button inside the card on ${screen}`, async ({
      page,
      profilePage,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await createUser(page.request, { ...newUser(), name: uniqueName().padEnd(40, 'a') });

      await profilePage.goto();

      await expectInsideHorizontally(profilePage.heading, profilePage.card);
      await expectInsideHorizontally(profilePage.logOutButton, profilePage.card);
    });
  }

  test('opens from the avatar in the navbar', async ({ page, navbar, profilePage }) => {
    await createSignedInUser(page);
    await open(page, '/');

    await navbar.profileLink.click();

    await expect(page).toHaveURL('/profile');
    await expect(profilePage.heading).toBeVisible();
  });

  test('"Log out" signs out and goes to the landing page', async ({
    page,
    navbar,
    profilePage,
  }) => {
    await createSignedInUser(page);
    await profilePage.goto();

    await profilePage.logOutButton.click();

    await expect(page).toHaveURL('/');
    await expect(navbar.signInLink).toBeVisible();
  });

  test('saves a found tag and a new one as interests, and shows them after a reload', async ({
    page,
    request,
    profilePage,
  }) => {
    const foundTopic = `Ethics of ${uniqueName()}`;
    const newTopic = `History of ${uniqueName()}`;
    await saveInterests(request, await createUser(request), [foundTopic]);
    await createSignedInUser(page);
    await profilePage.goto();

    await profilePage.saveInterests([
      { query: foundTopic.toLowerCase(), option: foundTopic },
      { query: newTopic, option: `Add “${newTopic}”` },
    ]);
    await expect(profilePage.interests.getByRole('listitem')).toHaveText([foundTopic, newTopic]);
    await page.reload();

    await expect(profilePage.interests.getByRole('listitem')).toHaveText([foundTopic, newTopic]);
  });

  test('saves the social links, and shows them in their canonical form after a reload', async ({
    page,
    profilePage,
  }) => {
    await createSignedInUser(page);
    await profilePage.goto();

    await profilePage.saveSocialLinks({
      linkedin: 'linkedin.com/in/ivan-petrov/',
      x: 'https://twitter.com/ivan_petrov',
    });
    await expect(profilePage.socialLinks.getByRole('link', { name: 'LinkedIn' })).toBeVisible();
    await page.reload();

    await expect(profilePage.socialLinks.getByRole('link', { name: 'LinkedIn' })).toHaveAttribute(
      'href',
      'https://www.linkedin.com/in/ivan-petrov'
    );
    await expect(profilePage.socialLinks.getByRole('link', { name: 'X' })).toHaveAttribute(
      'href',
      'https://x.com/ivan_petrov'
    );
  });

  test.describe('deleting the account', () => {
    test('deletes it with the password, signs out and goes to the landing page', async ({
      page,
      navbar,
      profilePage,
    }) => {
      const user = await createSignedInUser(page);
      await profilePage.goto();

      await profilePage.deleteAccount(user.password);

      await expect(page).toHaveURL('/');
      await expect(navbar.signInLink).toBeVisible();
      expect(await refreshTokenCookie(page)).toBeUndefined();
    });

    test('the deleted name and password no longer log in', async ({
      page,
      profilePage,
      registerPage,
    }) => {
      const user = await createSignedInUser(page);
      await profilePage.goto();
      await profilePage.deleteAccount(user.password);
      await expect(page).toHaveURL('/');

      await registerPage.goto('/register?tab=login');
      await registerPage.logIn(user);

      await expect(registerPage.alert).toHaveText('Username or password is incorrect');
    });

    test('a wrong password shows an error under the field, and keeps the account', async ({
      page,
      profilePage,
    }) => {
      const user = await createSignedInUser(page);
      await profilePage.goto();

      await profilePage.deleteAccount('wrong-password');

      await expect(profilePage.password).toHaveAccessibleDescription('Password is incorrect');
      await expect(profilePage.password).toHaveAttribute('aria-invalid', 'true');
      await page.reload();
      await expect(profilePage.heading).toHaveText(`Signed in as ${user.name}`);
    });

    test('shows a connection error above the button when the request fails', async ({
      page,
      profilePage,
    }) => {
      const user = await createSignedInUser(page);
      await profilePage.goto();
      await fakeApi(page, '/me', 'network-error');

      await profilePage.deleteAccount(user.password);

      await expect(profilePage.alert).toHaveText("Can't reach the server. Check your connection.");
      await expect(page).toHaveURL('/profile');
    });
  });
});
