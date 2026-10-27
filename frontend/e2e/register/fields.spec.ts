import { expect, test } from '../support/test';

test.describe('Register page', () => {
  test.describe('fields', () => {
    test('Sign up hints that the name takes up to 50 letters; Log in has no hint', async ({
      registerPage,
    }) => {
      await registerPage.goto();
      await expect(registerPage.name).toHaveAccessibleDescription('Up to 50 letters, without spaces.');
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
});
