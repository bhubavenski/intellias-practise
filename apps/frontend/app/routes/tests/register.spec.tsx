import { act, cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { errAsync, ok, okAsync, ResultAsync, type Result } from 'neverthrow';
import { Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { CallError } from '~/api/errors';
import type { Credentials, RegisterError, Registration, SigninError } from '~/api/generated';
import { notify } from '~/components/notify';
import { fetchCurrentUser, registerUser, signinUser } from '~/features/auth/auth.data';
import { findTags } from '~/features/catalog/catalog.data';
import { saveBio, saveInterests } from '~/features/profile/profile.data';
import { useAuth } from '~/features/auth/auth-provider';
import { renderWithSession } from '~/tests/render-with-session';
import { fakeSignedOut } from '~/tests/session';
import Register from '../register';

vi.mock('~/features/auth/auth.data');
vi.mock('~/features/catalog/catalog.data');
vi.mock('~/features/profile/profile.data');
vi.mock('~/components/notify');

beforeEach(() => {
  fakeSignedOut();
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

const credentials = { name: 'ivan', password: 'secret-1' };
const registration = { ...credentials, email: 'ivan@example.com' };
const registered = { user: { id: 1, name: 'ivan' }, accessToken: 'access-token' };

function SessionStatus() {
  const { status, user } = useAuth();
  const description = status === 'signed-in' ? `Signed in as ${user.name}` : status;

  return <p>{description}</p>;
}

function renderRegister(url = '/register') {
  renderWithSession(
    <>
      <Routes>
        <Route path="/register" element={<Register />} />
        <Route path="/" element={<h1>Landing page</h1>} />
        <Route path="/posts/new" element={<h1>New post page</h1>} />
      </Routes>
      <SessionStatus />
    </>,
    url
  );
}

async function registerAs({ name, email, password }: Registration) {
  const user = userEvent.setup();
  renderRegister();
  await user.type(screen.getByLabelText('Name'), name);
  await user.type(screen.getByLabelText('Email'), email);
  await user.type(screen.getByLabelText('Password'), password);
  await user.click(screen.getByRole('button', { name: 'Create account' }));
}

function fieldLabelOf(element: HTMLElement) {
  return element.closest('label')?.firstChild?.textContent ?? undefined;
}

describe('Register', () => {
  test('registers with the typed name, email and password, and welcomes the user', async () => {
    vi.mocked(registerUser).mockReturnValue(okAsync(registered));

    await registerAs(registration);

    await screen.findByText('Welcome, ivan!');
    expect(registerUser).toHaveBeenCalledExactlyOnceWith(registration);
  });

  test('signs the new user in, without loading the user again', async () => {
    vi.mocked(registerUser).mockReturnValue(okAsync(registered));

    await registerAs(registration);

    await screen.findByText('Signed in as ivan');
    expect(fetchCurrentUser).not.toHaveBeenCalled();
  });

  test('asks for a name, an email and a password, without registering, when they are empty', async () => {
    const user = userEvent.setup();
    renderRegister();

    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(fieldLabelOf(await screen.findByText('Enter a name'))).toBe('Name');
    expect(fieldLabelOf(screen.getByText('Enter an email'))).toBe('Email');
    expect(fieldLabelOf(screen.getByText('Enter a password'))).toBe('Password');
    expect(registerUser).not.toHaveBeenCalled();
  });

  test.each(['ivan', 'ivan@', 'ivan@example', 'ivan petrov@example.com'])(
    'rejects the email %j, without registering',
    async (email) => {
      await registerAs({ ...registration, email });

      const error = await screen.findByText('Enter an email address, like ivan@example.com');
      expect(fieldLabelOf(error)).toBe('Email');
      expect(registerUser).not.toHaveBeenCalled();
    }
  );

  test.each(['ivan petrov', ' ivan', 'ivan!', 'ivan_92', 'ivan2', '@ivan'])(
    'rejects the name %j, without registering',
    async (name) => {
      await registerAs({ ...registration, name });

      const error = await screen.findByText('Use only letters, without spaces, digits or symbols');
      expect(fieldLabelOf(error)).toBe('Name');
      expect(registerUser).not.toHaveBeenCalled();
    }
  );

  test('rejects a name over 50 letters, without registering', async () => {
    await registerAs({ ...registration, name: 'a'.repeat(51) });

    expect(fieldLabelOf(await screen.findByText('Use up to 50 letters'))).toBe('Name');
    expect(registerUser).not.toHaveBeenCalled();
  });

  test.each([
    ['secret1', 'Use at least 8 characters'],
    ['12345678', 'Add a letter'],
    ['password', 'Add a digit'],
  ])('rejects the password %j with "%s", without registering', async (password, message) => {
    await registerAs({ ...registration, password });

    expect(fieldLabelOf(await screen.findByText(message))).toBe('Password');
    expect(registerUser).not.toHaveBeenCalled();
  });

  test('accepts a password in another alphabet', async () => {
    vi.mocked(registerUser).mockReturnValue(okAsync(registered));

    await registerAs({ ...registration, password: 'парола-1' });

    await screen.findByText('Welcome, ivan!');
    expect(registerUser).toHaveBeenCalledExactlyOnceWith({ ...registration, password: 'парола-1' });
  });

  test('accepts a name in another alphabet', async () => {
    vi.mocked(registerUser).mockReturnValue(
      okAsync({ ...registered, user: { id: 1, name: 'Иван' } })
    );

    await registerAs({ ...registration, name: 'Иван' });

    await screen.findByText('Welcome, Иван!');
    expect(registerUser).toHaveBeenCalledExactlyOnceWith({ ...registration, name: 'Иван' });
  });

  test('disables the button while registering', async () => {
    let finish!: (result: Result<typeof registered, RegisterError | CallError>) => void;
    vi.mocked(registerUser).mockReturnValue(
      new ResultAsync(new Promise((resolve) => (finish = resolve)))
    );

    await registerAs(registration);

    const button = await screen.findByRole('button', { name: 'Creating account…' });
    expect(button).toHaveProperty('disabled', true);
    await act(async () => finish(ok(registered)));
    await screen.findByText('Welcome, ivan!');
  });

  test('shows USER_TAKEN above the button', async () => {
    vi.mocked(registerUser).mockReturnValue(
      errAsync({ code: 'USER_TAKEN', message: 'User with this name or email already exists' })
    );

    await registerAs(registration);

    const error = await screen.findByText('User with this name or email already exists');
    expect(fieldLabelOf(error)).toBeUndefined();
  });

  test('shows the issues of INVALID_BODY under their fields, and the rest above the button', async () => {
    vi.mocked(registerUser).mockReturnValue(
      errAsync({
        code: 'INVALID_BODY',
        message: 'Invalid body',
        issues: [
          { code: 'too_small', path: ['password'], message: 'Too small' },
          { code: 'invalid_format', path: ['email'], message: 'Invalid email address' },
          { code: 'unrecognized_keys', path: ['role'], message: 'Unknown field' },
        ],
      })
    );

    await registerAs(registration);

    expect(fieldLabelOf(await screen.findByText('Too small'))).toBe('Password');
    expect(fieldLabelOf(screen.getByText('Invalid email address'))).toBe('Email');
    expect(fieldLabelOf(screen.getByText('Unknown field'))).toBeUndefined();
  });

  test('tells the user to wait, above the button, after too many attempts', async () => {
    vi.mocked(registerUser).mockReturnValue(
      errAsync({ code: 'TOO_MANY_REQUESTS', message: 'Rate limit exceeded, retry in 14 minutes.' })
    );

    await registerAs(registration);

    const error = await screen.findByText(
      'Too many attempts. Please wait a few minutes and try again.'
    );
    expect(fieldLabelOf(error)).toBeUndefined();
  });

  test('shows NETWORK_ERROR above the button', async () => {
    vi.mocked(registerUser).mockReturnValue(errAsync({ type: 'NETWORK_ERROR' }));

    await registerAs(registration);

    const error = await screen.findByText("Can't reach the server. Check your connection.");
    expect(fieldLabelOf(error)).toBeUndefined();
  });

  test.each<RegisterError | CallError>([
    { type: 'INVALID_JSON' },
    { type: 'UNEXPECTED_STATUS', status: 500 },
    { code: 'INVALID_JSON', message: 'The body is not valid JSON' },
    { code: 'INTERNAL_ERROR', message: 'Internal server error' },
  ])(
    'shows a generic error above the button for %j',
    async (registerError) => {
      vi.mocked(registerUser).mockReturnValue(errAsync(registerError));

      await registerAs(registration);

      const error = await screen.findByText('Something went wrong. Please try again.');
      expect(fieldLabelOf(error)).toBeUndefined();
    }
  );

  test('shows a generic error above the button for a code from a newer API', async () => {
    const newerApiError = { code: 'ACCOUNT_LOCKED', message: 'Account locked' };
    vi.mocked(registerUser).mockReturnValue(errAsync(newerApiError as unknown as RegisterError));

    await registerAs(registration);

    const error = await screen.findByText('Something went wrong. Please try again.');
    expect(fieldLabelOf(error)).toBeUndefined();
  });
});

describe('Register, about you', () => {
  const law = { id: 3, name: 'Law' };

  beforeEach(() => {
    vi.mocked(registerUser).mockReturnValue(okAsync(registered));
    vi.mocked(findTags).mockReturnValue(okAsync([law]));
    vi.mocked(saveBio).mockReturnValue(okAsync('I read about law.'));
    vi.mocked(saveInterests).mockReturnValue(okAsync([law]));
  });

  async function fillRegistration(user: ReturnType<typeof userEvent.setup>) {
    await user.type(screen.getByLabelText('Name'), registration.name);
    await user.type(screen.getByLabelText('Email'), registration.email);
    await user.type(screen.getByLabelText('Password'), registration.password);
  }

  async function addTopic(user: ReturnType<typeof userEvent.setup>, name: string) {
    await user.type(screen.getByRole('combobox', { name: 'Topics' }), name);
    await user.click(await screen.findByRole('option', { name }));
  }

  test('saves the bio and the topics given, once the account is created', async () => {
    const user = userEvent.setup();
    renderRegister();
    await fillRegistration(user);

    await user.type(screen.getByLabelText('Bio'), 'I read about law.');
    await addTopic(user, 'Law');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    await screen.findByText('Welcome, ivan!');
    expect(registerUser).toHaveBeenCalledExactlyOnceWith(registration);
    expect(saveBio).toHaveBeenCalledExactlyOnceWith('I read about law.');
    expect(saveInterests).toHaveBeenCalledExactlyOnceWith(['Law']);
    expect(vi.mocked(registerUser).mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(saveBio).mock.invocationCallOrder[0]!
    );
  });

  test('saves no bio and no topics when none are given', async () => {
    await registerAs(registration);

    await screen.findByText('Welcome, ivan!');
    expect(saveBio).not.toHaveBeenCalled();
    expect(saveInterests).not.toHaveBeenCalled();
  });

  test('counts the characters of the bio, up to 400', async () => {
    const user = userEvent.setup();
    renderRegister();

    await user.type(screen.getByLabelText('Bio'), 'Law');

    screen.getByText('3 / 400');
    expect(screen.getByLabelText('Bio').getAttribute('maxlength')).toBe('400');
  });

  test('welcomes the user, and says to add the bio or topics on the profile, when they fail to save', async () => {
    vi.mocked(saveInterests).mockReturnValue(
      errAsync({ code: 'INTERNAL_ERROR', message: 'Internal server error' })
    );
    const user = userEvent.setup();
    renderRegister();
    await fillRegistration(user);

    await addTopic(user, 'Law');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    await screen.findByText('Welcome, ivan!');
    expect(notify.warning).toHaveBeenCalledExactlyOnceWith(
      "Your account is ready, but your bio or topics weren't saved. Add them on your profile."
    );
  });

  test('asks for 20 topics at most, without creating the account', async () => {
    vi.mocked(findTags).mockReturnValue(okAsync([]));
    const user = userEvent.setup();
    renderRegister();
    await fillRegistration(user);

    for (let topic = 1; topic <= 21; topic += 1) {
      await user.click(screen.getByRole('combobox', { name: 'Topics' }));
      await user.paste(`Topic ${topic}`);
      await user.click(await screen.findByRole('option', { name: `Add “Topic ${topic}”` }));
    }
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    await screen.findByText('Choose up to 20 topics.');
    expect(registerUser).not.toHaveBeenCalled();
  });
});

describe('Register tabs', () => {
  test('opens on Sign Up and switches to Log In and back', async () => {
    const user = userEvent.setup();
    renderRegister();

    expect(screen.getByRole('tab', { name: 'Sign up' })).toHaveProperty('ariaSelected', 'true');
    expect(screen.getByRole('heading', { name: 'Start your library' })).toBeDefined();

    await user.click(screen.getByRole('tab', { name: 'Log in' }));

    expect(screen.getByRole('tab', { name: 'Log in' })).toHaveProperty('ariaSelected', 'true');
    expect(screen.getByRole('heading', { name: 'Welcome back, reader' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Log in' })).toBeDefined();

    await user.click(screen.getByRole('tab', { name: 'Sign up' }));

    expect(screen.getByRole('button', { name: 'Create account' })).toBeDefined();
  });

  test('opens on Log In when the link asks for it', () => {
    renderRegister('/register?tab=login');

    expect(screen.getByRole('tab', { name: 'Log in' })).toHaveProperty('ariaSelected', 'true');
    expect(screen.getByRole('heading', { name: 'Welcome back, reader' })).toBeDefined();
  });

  test('toggles the password visibility', async () => {
    const user = userEvent.setup();
    renderRegister();
    const password = screen.getByLabelText('Password');

    expect(password).toHaveProperty('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(password).toHaveProperty('type', 'text');
    await user.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(password).toHaveProperty('type', 'password');
  });
});

describe('Log In', () => {
  async function logInAs({ name, password }: Credentials, url = '/register') {
    const user = userEvent.setup();
    renderRegister(url);
    await user.click(screen.getByRole('tab', { name: 'Log in' }));
    await user.type(screen.getByLabelText('Name'), name);
    await user.type(screen.getByLabelText('Password'), password);
    await user.click(screen.getByRole('button', { name: 'Log in' }));
  }

  test('signs in with the typed name and password, and goes to the landing page signed in', async () => {
    vi.mocked(signinUser).mockReturnValue(okAsync({ accessToken: 'access-token' }));
    vi.mocked(fetchCurrentUser).mockReturnValue(okAsync({ ...registered.user, avatar: null }));

    await logInAs(credentials);

    await screen.findByRole('heading', { name: 'Landing page' });
    expect(screen.getByText('Signed in as ivan')).toBeDefined();
    expect(signinUser).toHaveBeenCalledExactlyOnceWith(credentials);
    expect(registerUser).not.toHaveBeenCalled();
  });

  test('goes back to the page in redirectTo after signing in', async () => {
    vi.mocked(signinUser).mockReturnValue(okAsync({ accessToken: 'access-token' }));
    vi.mocked(fetchCurrentUser).mockReturnValue(okAsync({ ...registered.user, avatar: null }));

    await logInAs(credentials, '/register?tab=login&redirectTo=%2Fposts%2Fnew');

    await screen.findByRole('heading', { name: 'New post page' });
  });

  test('goes to the landing page instead of a redirectTo on another site', async () => {
    vi.mocked(signinUser).mockReturnValue(okAsync({ accessToken: 'access-token' }));
    vi.mocked(fetchCurrentUser).mockReturnValue(okAsync({ ...registered.user, avatar: null }));

    await logInAs(credentials, '/register?tab=login&redirectTo=%2F%2Fevil.example%2Fposts%2Fnew');

    await screen.findByRole('heading', { name: 'Landing page' });
  });

  test('stays on the form, signed out, when the user can’t be loaded after signing in', async () => {
    vi.mocked(signinUser).mockReturnValue(okAsync({ accessToken: 'access-token' }));
    vi.mocked(fetchCurrentUser).mockReturnValue(errAsync({ type: 'NETWORK_ERROR' }));

    await logInAs(credentials);

    const error = await screen.findByText("Can't reach the server. Check your connection.");
    expect(fieldLabelOf(error)).toBeUndefined();
    expect(screen.getByText('signed-out')).toBeDefined();
  });

  test('asks for a name and a password, without signing in, when they are empty', async () => {
    const user = userEvent.setup();
    renderRegister();
    await user.click(screen.getByRole('tab', { name: 'Log in' }));

    await user.click(screen.getByRole('button', { name: 'Log in' }));

    expect(fieldLabelOf(await screen.findByText('Enter a name'))).toBe('Name');
    expect(fieldLabelOf(screen.getByText('Enter a password'))).toBe('Password');
    expect(signinUser).not.toHaveBeenCalled();
  });

  test('disables the button while signing in', async () => {
    vi.mocked(fetchCurrentUser).mockReturnValue(okAsync({ ...registered.user, avatar: null }));
    let finish!: (result: Result<{ accessToken: string }, SigninError | CallError>) => void;
    vi.mocked(signinUser).mockReturnValue(
      new ResultAsync(new Promise((resolve) => (finish = resolve)))
    );

    await logInAs(credentials);

    const button = await screen.findByRole('button', { name: 'Logging in…' });
    expect(button).toHaveProperty('disabled', true);
    await act(async () => finish(ok({ accessToken: 'access-token' })));
    await screen.findByRole('heading', { name: 'Landing page' });
  });

  test.each<{ name: string; signinError: SigninError | CallError; message: string }>([
    {
      name: 'WRONG_CREDENTIALS',
      signinError: { code: 'WRONG_CREDENTIALS', message: 'Username or password is incorrect' },
      message: 'Username or password is incorrect',
    },
    {
      name: 'TOO_MANY_REQUESTS',
      signinError: {
        code: 'TOO_MANY_REQUESTS',
        message: 'Rate limit exceeded, retry in 14 minutes.',
      },
      message: 'Too many attempts. Please wait a few minutes and try again.',
    },
    {
      name: 'NETWORK_ERROR',
      signinError: { type: 'NETWORK_ERROR' },
      message: "Can't reach the server. Check your connection.",
    },
    {
      name: 'an answer that isn’t JSON',
      signinError: { type: 'INVALID_JSON' },
      message: 'Something went wrong. Please try again.',
    },
    {
      name: 'UNEXPECTED_STATUS',
      signinError: { type: 'UNEXPECTED_STATUS', status: 502 },
      message: 'Something went wrong. Please try again.',
    },
    {
      name: 'INTERNAL_ERROR',
      signinError: { code: 'INTERNAL_ERROR', message: 'Internal server error' },
      message: 'Something went wrong. Please try again.',
    },
    {
      name: 'a code from a newer API',
      signinError: { code: 'ACCOUNT_LOCKED', message: 'Account locked' } as unknown as SigninError,
      message: 'Something went wrong. Please try again.',
    },
  ])('shows $name above the button', async ({ signinError, message }) => {
    vi.mocked(signinUser).mockReturnValue(errAsync(signinError));

    await logInAs(credentials);

    const error = await screen.findByText(message);
    expect(fieldLabelOf(error)).toBeUndefined();
  });

  test('shows the issues of INVALID_BODY under their fields', async () => {
    vi.mocked(signinUser).mockReturnValue(
      errAsync({
        code: 'INVALID_BODY',
        message: 'Invalid body',
        issues: [{ code: 'too_small', path: ['name'], message: 'Too small' }],
      })
    );

    await logInAs(credentials);

    expect(fieldLabelOf(await screen.findByText('Too small'))).toBe('Name');
  });
});
