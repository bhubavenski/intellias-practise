import { createSignedInUser, fakeApi, refreshTokenCookie } from '../support/api';
import { open } from '../support/open';
import { expect, test } from '../support/test';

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
