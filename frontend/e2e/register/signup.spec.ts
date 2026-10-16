import {
  createUser,
  fakeApi,
  pauseApiRequests,
  newUser,
  recordApiRequests,
  refreshTokenCookie,
} from '../support/api';
import { expect, test } from '../support/test';

test.beforeEach(async ({ registerPage }) => {
  await registerPage.goto();
});

test.describe('Sign up', () => {
  test.describe('validation before sending', () => {
    test('asks for a name, an email and a password, sends nothing, and puts the cursor in the name', async ({
      page,
      registerPage,
    }) => {
      const requests = recordApiRequests(page, '/register');

      await registerPage.signUpButton.click();

      await expect(registerPage.name).toHaveAccessibleDescription('Enter a name');
      await expect(registerPage.email).toHaveAccessibleDescription('Enter an email');
      await expect(registerPage.password).toHaveAccessibleDescription('Enter a password');
      await expect(registerPage.name).toBeFocused();
      expect(requests).toHaveLength(0);
    });

    test('asks only for what is missing', async ({ registerPage }) => {
      await registerPage.name.fill('ivan');
      await registerPage.signUpButton.click();

      await expect(registerPage.email).toHaveAccessibleDescription('Enter an email');
      await expect(registerPage.password).toHaveAccessibleDescription('Enter a password');
      await expect(registerPage.name).toHaveAccessibleDescription('Letters only, without spaces.');
      await expect(registerPage.email).toBeFocused();
    });

    for (const [name, why] of [
      ['ivan petrov', 'a space'],
      [' ivan', 'a leading space'],
      ['ivan2', 'a digit'],
      ['ivan!', 'a symbol'],
      ['ivan_petrov', 'an underscore'],
      ['@ivan', 'a leading symbol'],
    ]) {
      test(`rejects a name with ${why} ("${name}"), without sending it`, async ({
        page,
        registerPage,
      }) => {
        const requests = recordApiRequests(page, '/register');

        await registerPage.signUp({ name, email: 'ivan@example.com', password: 'secret-1' });

        await expect(registerPage.name).toHaveAccessibleDescription(
          'Use only letters, without spaces, digits or symbols'
        );
        await expect(registerPage.page.getByText('Letters only, without spaces.')).toBeHidden();
        expect(requests).toHaveLength(0);
      });
    }

    test('clears an error as soon as the field is fixed, and brings the hint back', async ({
      registerPage,
    }) => {
      await registerPage.signUp({ name: 'ivan2', email: 'ivan@example.com', password: '' });
      await expect(registerPage.name).toHaveAccessibleDescription(
        'Use only letters, without spaces, digits or symbols'
      );

      await registerPage.name.fill('ivan');
      await registerPage.password.fill('s');

      await expect(registerPage.name).toHaveAccessibleDescription('Letters only, without spaces.');
      await expect(registerPage.name).not.toHaveAttribute('aria-invalid');
      await expect(registerPage.password).toHaveAccessibleDescription('');
    });
  });

  test.describe('with the API', () => {
    test('creates the account, signs the user in and welcomes them', async ({
      page,
      registerPage,
    }) => {
      const user = newUser();
      const sent = page.waitForRequest((request) => request.url().endsWith('/register') && request.method() === 'POST');

      await registerPage.signUp(user);

      expect((await sent).postDataJSON()).toEqual(user);
      await expect(page.getByText(`Welcome, ${user.name}!`)).toBeVisible();
      await expect(registerPage.name).toBeHidden();
      await expect(page.getByRole('link', { name: 'Go to the home page' })).toBeVisible();

      const cookie = await refreshTokenCookie(page);
      expect(cookie, 'the refresh token cookie').toMatchObject({ httpOnly: true, sameSite: 'Strict' });
    });

    test('submits with Enter', async ({ page, registerPage }) => {
      const user = newUser();
      await registerPage.name.fill(user.name);
      await registerPage.email.fill(user.email);
      await registerPage.password.fill(user.password);

      await registerPage.password.press('Enter');

      await expect(page.getByText(`Welcome, ${user.name}!`)).toBeVisible();
    });

    test('disables the submit button while the account is being created', async ({
      page,
      registerPage,
    }) => {
      const release = await pauseApiRequests(page, '/register');
      const user = newUser();

      await registerPage.signUp(user);

      const pending = page.getByRole('button', { name: 'Creating account…' });
      await expect(pending).toBeDisabled();
      release();
      await expect(page.getByText(`Welcome, ${user.name}!`)).toBeVisible();
    });

    test('shows an error under the name when it’s taken', async ({
      request,
      registerPage,
    }) => {
      const existing = await createUser(request);

      await registerPage.signUp({ ...newUser(), name: existing.name, password: 'another-password' });

      await expect(registerPage.name).toHaveAccessibleDescription(
        'User with this name already exists'
      );
      await expect(registerPage.name).toHaveValue(existing.name);
      await expect(registerPage.password).toHaveValue('another-password');
      await expect(registerPage.alert).toBeHidden();
    });

    test('shows an error under the email when it’s taken', async ({
      request,
      registerPage,
    }) => {
      const existing = await createUser(request);

      await registerPage.signUp({ ...newUser(), email: existing.email.toUpperCase() });

      await expect(registerPage.email).toHaveAccessibleDescription(
        'User with this email already exists'
      );
      await expect(registerPage.alert).toBeHidden();
    });

    test('"Go to the home page" leads to the landing page', async ({ page, registerPage }) => {
      await registerPage.signUp(newUser());

      await page.getByRole('link', { name: 'Go to the home page' }).click();

      await expect(page).toHaveURL('/');
    });
  });

  test.describe('when the API fails', () => {
    test('shows a connection error when the request fails', async ({
      page,
      registerPage,
    }) => {
      await fakeApi(page, '/register', 'network-error');

      await registerPage.signUp(newUser());

      await expect(registerPage.alert).toHaveText("Can't reach the server. Check your connection.");
    });

    test('tells the user to wait after too many attempts', async ({ page, registerPage }) => {
      await fakeApi(page, '/register', {
        status: 429,
        json: { code: 'TOO_MANY_REQUESTS', message: 'Rate limit exceeded, retry in 14 minutes.' },
      });

      await registerPage.signUp(newUser());

      await expect(registerPage.alert).toHaveText(
        'Too many attempts. Please wait a few minutes and try again.'
      );
    });

    test('shows a generic error on a server error', async ({ page, registerPage }) => {
      await fakeApi(page, '/register', {
        status: 500,
        json: { code: 'INTERNAL_ERROR', message: 'Internal server error' },
      });

      await registerPage.signUp(newUser());

      await expect(registerPage.alert).toHaveText('Something went wrong. Please try again.');
    });

    test('shows a generic error when the answer isn’t JSON', async ({ page, registerPage }) => {
      await fakeApi(page, '/register', { status: 201, body: '<html>not json</html>' });

      await registerPage.signUp(newUser());

      await expect(registerPage.alert).toHaveText('Something went wrong. Please try again.');
    });

    test('puts the API’s validation issues under their fields, and the rest above the button', async ({
      page,
      registerPage,
    }) => {
      await fakeApi(page, '/register', {
        status: 400,
        json: {
          code: 'INVALID_BODY',
          message: 'Invalid body',
          issues: [
            { code: 'too_small', path: ['password'], message: 'Too small' },
            { code: 'unrecognized_keys', path: ['role'], message: 'Unknown field' },
          ],
        },
      });

      await registerPage.signUp(newUser());

      await expect(registerPage.password).toHaveAccessibleDescription('Too small');
      await expect(registerPage.alert).toHaveText('Unknown field');
    });

    test('after a failed request, keeps the input and lets the user try again', async ({
      page,
      registerPage,
    }) => {
      await fakeApi(
        page,
        '/register',
        { status: 500, json: { code: 'INTERNAL_ERROR', message: 'Internal server error' } },
        1
      );
      const user = newUser();

      await registerPage.signUp(user);
      await expect(registerPage.alert).toBeVisible();
      await expect(registerPage.name).toHaveValue(user.name);
      await expect(registerPage.password).toHaveValue(user.password);

      await registerPage.signUpButton.click();

      await expect(page.getByText(`Welcome, ${user.name}!`)).toBeVisible();
    });
  });
});
