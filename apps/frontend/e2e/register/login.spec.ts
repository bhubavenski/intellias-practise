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
  await registerPage.goto('/register?tab=login');
});

test.describe('Log in', () => {
  test.describe('validation before sending', () => {
    test('asks for a name and a password, and sends nothing', async ({ page, registerPage }) => {
      const requests = recordApiRequests(page, '/signin');

      await registerPage.logInButton.click();

      await expect(registerPage.name).toHaveAccessibleDescription('Enter a name');
      await expect(registerPage.password).toHaveAccessibleDescription('Enter a password');
      await expect(registerPage.name).toBeFocused();
      expect(requests).toHaveLength(0);
    });

    test('doesn’t check the name’s format: any name is sent, and the API decides', async ({
      page,
      registerPage,
    }) => {
      const requests = recordApiRequests(page, '/signin');

      await registerPage.logIn({ name: 'ivan petrov 2', password: 'secret-1' });

      await expect(registerPage.alert).toHaveText('Username or password is incorrect');
      expect(requests).toHaveLength(1);
    });
  });

  test.describe('with the API', () => {
    test('signs in with the right name and password, and goes to the landing page signed in', async ({
      page,
      request,
      registerPage,
      navbar,
    }) => {
      const user = await createUser(request);
      await page.context().clearCookies();
      const sent = page.waitForRequest(
        (req) => req.url().endsWith('/signin') && req.method() === 'POST'
      );

      await registerPage.logIn(user);

      expect((await sent).postDataJSON()).toEqual({ name: user.name, password: user.password });
      await expect(page).toHaveURL('/');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        'Read, note, and discuss all in one place'
      );
      await expect(navbar.logOutButton).toBeVisible();
      await expect(navbar.profileLink).toBeVisible();

      const cookie = await refreshTokenCookie(page);
      expect(cookie, 'the refresh token cookie').toMatchObject({ httpOnly: true, sameSite: 'Strict' });
    });

    test('submits with Enter', async ({ page, request, registerPage }) => {
      const user = await createUser(request);
      await registerPage.name.fill(user.name);
      await registerPage.password.fill(user.password);

      await registerPage.password.press('Enter');

      await expect(page).toHaveURL('/');
    });

    test('disables the submit button while logging in', async ({
      page,
      request,
      registerPage,
    }) => {
      const user = await createUser(request);
      const release = await pauseApiRequests(page, '/signin');

      await registerPage.logIn(user);

      await expect(page.getByRole('button', { name: 'Logging in…' })).toBeDisabled();
      release();
      await expect(page).toHaveURL('/');
    });

    test('shows one error above the button for a wrong password', async ({
      request,
      registerPage,
    }) => {
      const user = await createUser(request);

      await registerPage.logIn({ name: user.name, password: 'wrong-password' });

      await expect(registerPage.alert).toHaveText('Username or password is incorrect');
      await expect(registerPage.name).not.toHaveAttribute('aria-invalid');
      await expect(registerPage.password).not.toHaveAttribute('aria-invalid');
      await expect(registerPage.name).toHaveValue(user.name);
      await expect(registerPage.password).toHaveValue('wrong-password');
    });

    test('an unknown name gets the same message, so it doesn’t tell which names exist', async ({
      registerPage,
    }) => {
      await registerPage.logIn(newUser());

      await expect(registerPage.alert).toHaveText('Username or password is incorrect');
    });

    test('after a wrong password, the right one signs in', async ({
      page,
      request,
      registerPage,
    }) => {
      const user = await createUser(request);
      await registerPage.logIn({ name: user.name, password: 'wrong-password' });
      await expect(registerPage.alert).toBeVisible();

      await registerPage.password.fill(user.password);
      await registerPage.logInButton.click();

      await expect(page).toHaveURL('/');
    });
  });

  test.describe('when the API fails', () => {
    test('shows a connection error when the request fails', async ({
      page,
      registerPage,
    }) => {
      await fakeApi(page, '/signin', 'network-error');

      await registerPage.logIn(newUser());

      await expect(registerPage.alert).toHaveText("Can't reach the server. Check your connection.");
    });

    test('tells the user to wait after too many attempts', async ({ page, registerPage }) => {
      await fakeApi(page, '/signin', {
        status: 429,
        json: { code: 'TOO_MANY_REQUESTS', message: 'Rate limit exceeded, retry in 14 minutes.' },
      });

      await registerPage.logIn(newUser());

      await expect(registerPage.alert).toHaveText(
        'Too many attempts. Please wait a few minutes and try again.'
      );
    });

    test('shows a generic error on a server error', async ({ page, registerPage }) => {
      await fakeApi(page, '/signin', {
        status: 500,
        json: { code: 'INTERNAL_ERROR', message: 'Internal server error' },
      });

      await registerPage.logIn(newUser());

      await expect(registerPage.alert).toHaveText('Something went wrong. Please try again.');
    });

    test('shows a generic error when the answer isn’t JSON', async ({ page, registerPage }) => {
      await fakeApi(page, '/signin', { status: 200, body: '<html>not json</html>' });

      await registerPage.logIn(newUser());

      await expect(registerPage.alert).toHaveText('Something went wrong. Please try again.');
    });

    test('after a failed request, keeps the input and lets the user try again', async ({
      page,
      request,
      registerPage,
    }) => {
      const user = await createUser(request);
      await fakeApi(page, '/signin', 'network-error', 1);

      await registerPage.logIn(user);
      await expect(registerPage.alert).toBeVisible();
      await expect(registerPage.name).toHaveValue(user.name);

      await registerPage.logInButton.click();

      await expect(page).toHaveURL('/');
    });
  });
});
