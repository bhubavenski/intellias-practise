import { useState } from 'react';
import { useForm } from 'react-hook-form';
import {
  registerUser,
  signinUser,
  type Credentials,
  type RegisterError,
  type SigninError,
  type User,
} from './auth.data';

export function useRegisterForm() {
  const form = useForm<Credentials>({ defaultValues: { name: '', password: '' } });
  const [registeredUser, setRegisteredUser] = useState<User>();

  function showRegisterError(error: RegisterError) {
    switch (error.type) {
      case 'NAME_TAKEN':
        form.setError('name', { message: error.message });
        return;
      case 'INVALID_BODY':
        for (const issue of error.issues) {
          const field = issue.path[0];
          const isFormField = field === 'name' || field === 'password';
          form.setError(isFormField ? field : 'root', { message: issue.message });
        }
        return;
      case 'NETWORK_ERROR':
        form.setError('root', { message: "Can't reach the server. Check your connection." });
        return;
      case 'INVALID_JSON':
      case 'UNEXPECTED_STATUS':
        form.setError('root', { message: 'Something went wrong. Please try again.' });
        return;
    }
  }

  const onSubmit = form.handleSubmit(async (credentials) => {
    const result = await registerUser(credentials);

    result.match(({ user }) => setRegisteredUser(user), showRegisterError);
  });

  return { form, onSubmit, registeredUser };
}

export function useSigninForm() {
  const form = useForm<Credentials>({ defaultValues: { name: '', password: '' } });
  const [signedInName, setSignedInName] = useState<string>();

  function showSigninError(error: SigninError) {
    switch (error.type) {
      case 'WRONG_CREDENTIALS':
        form.setError('root', { message: error.message });
        return;
      case 'NETWORK_ERROR':
        form.setError('root', { message: "Can't reach the server. Check your connection." });
        return;
      case 'INVALID_JSON':
      case 'UNEXPECTED_STATUS':
        form.setError('root', { message: 'Something went wrong. Please try again.' });
        return;
    }
  }

  const onSubmit = form.handleSubmit(async (credentials) => {
    const result = await signinUser(credentials);

    result.match(() => setSignedInName(credentials.name), showSigninError);
  });

  return { form, onSubmit, signedInName };
}
