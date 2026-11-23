import type { ResultAsync } from 'neverthrow';
import { useState } from 'react';
import {
  useController,
  useForm,
  type FieldPath,
  type FieldValues,
  type UseFormReturn,
} from 'react-hook-form';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { callErrorMessage, SOMETHING_WENT_WRONG, unknownErrorMessage } from '~/api/error-messages';
import type { CallError } from '~/api/errors';
import type {
  Credentials,
  GetMeError,
  RegisterError,
  Registration,
  SigninError,
  SignoutError,
  User,
  ValidationIssue,
} from '~/api/generated';
import { notify } from '~/components/notify';
import { MAX_INTERESTS } from '~/features/profile/interests-field';
import { saveBio, saveInterests } from '~/features/profile/profile.data';
import { usePrefillForms } from '~/prefill-forms';
import {
  makeSampleRegistration,
  SAMPLE_BIO,
  SAMPLE_CREDENTIALS,
  SAMPLE_INTERESTS,
} from '~/sample-form-values';
import { withFreshAccessToken } from './access-token';
import { registerUser, signinUser } from './auth.data';
import { useAuth } from './auth-provider';

const TOO_MANY_ATTEMPTS = 'Too many attempts. Please wait a few minutes and try again.';

const PROFILE_START_NOT_SAVED =
  "Your account is ready, but your bio or topics weren't saved. Add them on your profile.";

const EMPTY_SIGNUP: SignupValues = { name: '', email: '', password: '', bio: '', interests: [] };
const EMPTY_CREDENTIALS: Credentials = { name: '', password: '' };

const REGISTRATION_FIELDS: FieldPath<SignupValues>[] = ['name', 'email', 'password'];
const CREDENTIALS_FIELDS: FieldPath<Credentials>[] = ['name', 'password'];

function startingSignupValues(prefillForms: boolean): SignupValues {
  if (!prefillForms) return EMPTY_SIGNUP;

  return { ...makeSampleRegistration(), bio: SAMPLE_BIO, interests: SAMPLE_INTERESTS };
}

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

/**
 * Signs the user up, then saves the bio and the topics they gave, with the session the sign-up
 * started. Those were checked before the account was created, so only an API failure keeps them
 * from being saved; the account stays, and the user is told to add them on their profile.
 */
export function useRegisterForm() {
  const prefillForms = usePrefillForms();
  const [startingValues] = useState(() => startingSignupValues(prefillForms));
  const form = useForm<SignupValues>({ defaultValues: startingValues });
  const { field: interestsField } = useController({
    name: 'interests',
    control: form.control,
    rules: { validate: hasAllowedInterestCount },
  });
  const [registeredUser, setRegisteredUser] = useState<User>();
  const { startSession } = useAuth();
  const onSubmit = form.handleSubmit(register);
  const bioLength = form.watch('bio').length;

  return {
    form,
    onSubmit,
    registeredUser,
    bioLength,
    interests: interestsField.value,
    setInterests: interestsField.onChange,
  };

  async function register({ name, email, password, bio, interests }: SignupValues) {
    const result = await registerUser({ name, email, password });
    if (result.isErr()) return showRegisterError(result.error);

    startSession(result.value);
    await saveProfileStart(bio, interests);
    setRegisteredUser(result.value.user);
  }

  async function saveProfileStart(bio: string, interests: string[]) {
    const saves: ResultAsync<unknown, unknown>[] = [];
    if (bio.trim() !== '') saves.push(withFreshAccessToken(() => saveBio(bio)));
    if (interests.length > 0) saves.push(withFreshAccessToken(() => saveInterests(interests)));

    const results = await Promise.all(saves);
    if (results.some((saved) => saved.isErr())) notify.warning(PROFILE_START_NOT_SAVED);
  }

  function hasAllowedInterestCount(names: string[]) {
    return names.length <= MAX_INTERESTS || `Choose up to ${MAX_INTERESTS} topics.`;
  }

  function showRegisterError(error: RegisterError | CallError) {
    if ('type' in error) return showCallError(form, error);

    switch (error.code) {
      case 'USER_TAKEN':
        form.setError('root', { message: error.message });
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
  const prefillForms = usePrefillForms();
  const startingCredentials = prefillForms ? SAMPLE_CREDENTIALS : EMPTY_CREDENTIALS;
  const form = useForm<Credentials>({ defaultValues: startingCredentials });
  const { startSessionWithToken } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTo = searchParams.get('redirectTo');
  const onSubmit = form.handleSubmit(signIn);

  return { form, onSubmit };

  async function signIn(credentials: Credentials) {
    const result = await signinUser(credentials).andThen(({ accessToken }) =>
      startSessionWithToken(accessToken)
    );

    await result.match(() => navigate(pageAfterSignIn()), showSigninError);
  }

  /** The page that sent the user to log in, unless it's on another site, e.g. `//evil.example`. */
  function pageAfterSignIn() {
    if (!redirectTo) return '/';

    const url = new URL(redirectTo, window.location.origin);
    const isOnThisSite = url.origin === window.location.origin;
    return isOnThisSite ? `${url.pathname}${url.search}` : '/';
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

  return { logOut, isLoggingOut };

  async function logOut() {
    setIsLoggingOut(true);
    const result = await signOut();
    setIsLoggingOut(false);
    if (result.isErr()) notify.error(signOutErrorMessage(result.error));
  }

  function signOutErrorMessage(error: SignoutError | CallError) {
    return 'type' in error ? callErrorMessage(error) : SOMETHING_WENT_WRONG;
  }
}

/**
 * Where a page for signed-in users sends a signed-out visitor: to log in and back to the page, or
 * to the landing page when they signed out on the page itself, where signing out goes anyway.
 */
export function useSignedOutRedirect(): string | undefined {
  const { status } = useAuth();
  const { pathname, search } = useLocation();
  const [wasSignedIn, setWasSignedIn] = useState(false);
  if (status === 'signed-in' && !wasSignedIn) setWasSignedIn(true);
  const redirect = status === 'signed-out' ? signedOutDestination() : undefined;

  return redirect;

  function signedOutDestination() {
    if (wasSignedIn) return '/';

    const params = new URLSearchParams({ tab: 'login', redirectTo: `${pathname}${search}` });
    return `/register?${params}`;
  }
}

/** A registration, and what the new user tells about themself if they like. */
type SignupValues = Registration & { bio: string; interests: string[] };
