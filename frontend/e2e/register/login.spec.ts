import {
  createUser,
  fakeApi,
  holdApi,
  newUser,
  recordApiRequests,
  refreshTokenCookie,
} from '../support/api';
import { expect, test } from '../support/test';

/*
 * The Log in tab. The users are registered straight through the API, then sign in through the form,
 * against the real API. The failures the API can't be made to produce are faked with page.route.
 */

test.beforeEach(async ({ registerPage }) => {
  await registerPage.goto('/register?tab=login');
});

test.describe('Log in › checks before sending', () => {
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

test.describe('Log in › with the API', () => {
  test('signs in with the right name and password, and welcomes the user back', async ({
    page,
    request,
    registerPage,
  }) => {
    const user = await createUser(request);
    await page.context().clearCookies();
    const sent = page.waitForRequest(
      (req) => req.url().endsWith('/signin') && req.method() === 'POST'
    );

    await registerPage.logIn(user);

    expect((await sent).postDataJSON()).toEqual(user);
    await expect(page.getByText(`Welcome back, ${user.name}!`)).toBeVisible();
    await expect(page.getByRole('link', { name: 'Go to the home page' })).toBeVisible();

    const cookie = await refreshTokenCookie(page);
    expect(cookie, 'the refresh token cookie').toMatchObject({ httpOnly: true, sameSite: 'Strict' });
  });

  test('submits with Enter', async ({ page, request, registerPage }) => {
    const user = await createUser(request);
    await registerPage.name.fill(user.name);
    await registerPage.password.fill(user.password);

    await registerPage.password.press('Enter');

    await expect(page.getByText(`Welcome back, ${user.name}!`)).toBeVisible();
  });

  test('says it’s logging in, and blocks the button meanwhile', async ({
    page,
    request,
    registerPage,
  }) => {
    const user = await createUser(request);
    const release = await holdApi(page, '/signin');

    await registerPage.logIn(user);

    await expect(page.getByRole('button', { name: 'Logging in…' })).toBeDisabled();
    release();
    await expect(page.getByText(`Welcome back, ${user.name}!`)).toBeVisible();
  });

  test('a wrong password gets one message above the button, and keeps what was typed', async ({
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

    await expect(page.getByText(`Welcome back, ${user.name}!`)).toBeVisible();
  });

  test('"Go to the home page" leads to the landing page', async ({
    page,
    request,
    registerPage,
  }) => {
    const user = await createUser(request);
    await registerPage.logIn(user);

    await page.getByRole('link', { name: 'Go to the home page' }).click();

    await expect(page).toHaveURL('/');
  });
});

test.describe('Log in › when the API fails', () => {
  test('says it can’t reach the server when the connection fails', async ({
    page,
    registerPage,
  }) => {
    await fakeApi(page, '/signin', 'network-error');

    await registerPage.logIn(newUser());

    await expect(registerPage.alert).toHaveText("Can't reach the server. Check your connection.");
  });

  test('says something went wrong on a server error', async ({ page, registerPage }) => {
    await fakeApi(page, '/signin', { status: 500, json: { errorMessage: 'Internal server error' } });

    await registerPage.logIn(newUser());

    await expect(registerPage.alert).toHaveText('Something went wrong. Please try again.');
  });

  test('says something went wrong when the answer isn’t JSON', async ({ page, registerPage }) => {
    await fakeApi(page, '/signin', { status: 200, body: '<html>not json</html>' });

    await registerPage.logIn(newUser());

    await expect(registerPage.alert).toHaveText('Something went wrong. Please try again.');
  });

  test('keeps what was typed, and a new attempt can succeed', async ({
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

    await expect(page.getByText(`Welcome back, ${user.name}!`)).toBeVisible();
  });
});
