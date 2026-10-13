import { useState } from 'react';
import { useForm, type UseFormReturn } from 'react-hook-form';
import { useNavigate } from 'react-router';
import type { CallError } from '~/api/errors';
import type {
  AuthSession,
  Credentials,
  GetMeError,
  RegisterError,
  SigninError,
  User,
  ValidationIssue,
} from '~/api/generated';
import { registerUser, signinUser } from './auth.data';
import { useAuth } from './auth-provider';

const CANT_REACH_SERVER = "Can't reach the server. Check your connection.";
const SOMETHING_WENT_WRONG = 'Something went wrong. Please try again.';

type CredentialsForm = UseFormReturn<Credentials>;

function showCallError(form: CredentialsForm, error: CallError) {
  const message = error.type === 'NETWORK_ERROR' ? CANT_REACH_SERVER : SOMETHING_WENT_WRONG;
  form.setError('root', { message });
}

/** Puts each issue under its field, and an issue about anything else above the button. */
function showIssues(form: CredentialsForm, issues: ValidationIssue[]) {
  for (const issue of issues) {
    const field = issue.path[0];
    const isFormField = field === 'name' || field === 'password';
    form.setError(isFormField ? field : 'root', { message: issue.message });
  }
}

export function useRegisterForm() {
  const form = useForm<Credentials>({ defaultValues: { name: '', password: '' } });
  const [registeredUser, setRegisteredUser] = useState<User>();
  const { startSession } = useAuth();
  const onSubmit = form.handleSubmit(register);

  return { form, onSubmit, registeredUser };

  async function register(credentials: Credentials) {
    const result = await registerUser(credentials);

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
      case 'INVALID_BODY':
        showIssues(form, error.issues);
        return;
      default:
        form.setError('root', { message: SOMETHING_WENT_WRONG });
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
        showIssues(form, error.issues);
        return;
      default:
        form.setError('root', { message: SOMETHING_WENT_WRONG });
    }
  }
}
