import { useState } from 'react';
import { useForm, type FieldPath, type FieldValues, type UseFormReturn } from 'react-hook-form';
import { useNavigate } from 'react-router';
import { callErrorMessage, SOMETHING_WENT_WRONG, unknownErrorMessage } from '~/api/error-messages';
import type { CallError } from '~/api/errors';
import type {
  AuthSession,
  Credentials,
  GetMeError,
  RegisterError,
  Registration,
  SigninError,
  SignoutError,
  User,
  ValidationIssue,
} from '~/api/generated';
import { registerUser, signinUser } from './auth.data';
import { useAuth } from './auth-provider';

const TOO_MANY_ATTEMPTS = 'Too many attempts. Please wait a few minutes and try again.';

const REGISTRATION_FIELDS: FieldPath<Registration>[] = ['name', 'email', 'password'];
const CREDENTIALS_FIELDS: FieldPath<Credentials>[] = ['name', 'password'];

function showCallError<Fields extends FieldValues>(form: UseFormReturn<Fields>, error: CallError) {
  form.setError('root', { message: callErrorMessage(error) });
}

/** Puts each issue under its field, and an issue about anything else above the button. */
function showIssues<Fields extends FieldValues>(
  form: UseFormReturn<Fields>,
  fields: FieldPath<Fields>[],
  issues: ValidationIssue[]
) {
  for (const issue of issues) {
    const field = fields.find((name) => name === issue.path[0]);
    form.setError(field ?? 'root', { message: issue.message });
  }
}

export function useRegisterForm() {
  const form = useForm<Registration>({ defaultValues: { name: '', email: '', password: '' } });
  const [registeredUser, setRegisteredUser] = useState<User>();
  const { startSession } = useAuth();
  const onSubmit = form.handleSubmit(register);

  return { form, onSubmit, registeredUser };

  async function register(registration: Registration) {
    const result = await registerUser(registration);

    result.match(welcome, showRegisterError);
  }

  function welcome(session: AuthSession) {
    startSession(session);
    setRegisteredUser(session.user);
  }

  function showRegisterError(error: RegisterError | CallError) {
    if ('type' in error) return showCallError(form, error);

    switch (error.code) {
      case 'NAME_TAKEN':
        form.setError('name', { message: error.message });
        return;
      case 'EMAIL_TAKEN':
        form.setError('email', { message: error.message });
        return;
      case 'INVALID_BODY':
        showIssues(form, REGISTRATION_FIELDS, error.issues);
        return;
      case 'TOO_MANY_REQUESTS':
        form.setError('root', { message: TOO_MANY_ATTEMPTS });
        return;
      case 'INVALID_JSON':
      case 'INTERNAL_ERROR':
        form.setError('root', { message: SOMETHING_WENT_WRONG });
        return;
      default:
        form.setError('root', { message: unknownErrorMessage(error) });
    }
  }
}

export function useSigninForm() {
  const form = useForm<Credentials>({ defaultValues: { name: '', password: '' } });
  const { startSessionWithToken } = useAuth();
  const navigate = useNavigate();
  const onSubmit = form.handleSubmit(signIn);

  return { form, onSubmit };

  async function signIn(credentials: Credentials) {
    const result = await signinUser(credentials).andThen(({ accessToken }) =>
      startSessionWithToken(accessToken)
    );

    await result.match(() => navigate('/'), showSigninError);
  }

  function showSigninError(error: SigninError | GetMeError | CallError) {
    if ('type' in error) return showCallError(form, error);

    switch (error.code) {
      case 'WRONG_CREDENTIALS':
        form.setError('root', { message: error.message });
        return;
      case 'INVALID_BODY':
        showIssues(form, CREDENTIALS_FIELDS, error.issues);
        return;
      case 'TOO_MANY_REQUESTS':
        form.setError('root', { message: TOO_MANY_ATTEMPTS });
        return;
      case 'INVALID_JSON':
      case 'INTERNAL_ERROR':
      case 'MISSING_ACCESS_TOKEN':
      case 'ACCESS_TOKEN_EXPIRED':
      case 'INVALID_ACCESS_TOKEN':
        form.setError('root', { message: SOMETHING_WENT_WRONG });
        return;
      default:
        form.setError('root', { message: unknownErrorMessage(error) });
    }
  }
}

export function useLogOut() {
  const { signOut } = useAuth();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [error, setError] = useState<string>();

  return { logOut, isLoggingOut, error };

  async function logOut() {
    setIsLoggingOut(true);
    setError(undefined);
    const result = await signOut();
    setIsLoggingOut(false);
    if (result.isErr()) setError(signOutErrorMessage(result.error));
  }

  function signOutErrorMessage(error: SignoutError | CallError) {
    return 'type' in error ? callErrorMessage(error) : SOMETHING_WENT_WRONG;
  }
}

/**
 * Where a page for signed-in users sends a signed-out visitor: to log in, or to the landing page
 * when they signed out on the page itself, where signing out goes anyway.
 */
export function useSignedOutRedirect(): string | undefined {
  const { status } = useAuth();
  const [wasSignedIn, setWasSignedIn] = useState(false);
  if (status === 'signed-in' && !wasSignedIn) setWasSignedIn(true);
  const redirect = status === 'signed-out' ? signedOutDestination() : undefined;

  return redirect;

  function signedOutDestination() {
    return wasSignedIn ? '/' : '/register?tab=login';
  }
}
