import { createSignedInUser } from '../support/api';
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
});
