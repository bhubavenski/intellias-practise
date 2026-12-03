import { CheckIcon, EnvelopeIcon, LockClosedIcon, UserIcon } from '@heroicons/react/24/outline';
import { useState, type FormEventHandler, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { LogoMark } from '~/components/logo-mark';
import { Button, ButtonLink } from '~/components/ui/button';
import { ErrorAlert } from '~/components/ui/error-alert';
import { PasswordField } from '~/components/ui/password-field';
import { tabId, tabPanelId, Tabs, type TabItem } from '~/components/ui/tabs';
import { TextAreaField } from '~/components/ui/text-area-field';
import { TextField } from '~/components/ui/text-field';
import { useRegisterForm, useSigninForm } from '~/features/auth/auth.hook';
import { ReadingCircle } from '~/features/auth/reading-circle';
import { MAX_BIO_LENGTH } from '~/features/profile/bio-form.hook';
import { InterestsField } from '~/features/profile/interests-field';
import type { Route } from './+types/register';

export const meta: Route.MetaFunction = () => [{ title: 'Sign up or log in · Library Community' }];

const NAME_PATTERN = /^\p{L}+$/u;

const MAX_NAME_LENGTH = 50;

const NAME_HINT = `Up to ${MAX_NAME_LENGTH} letters, without spaces.`;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const MIN_PASSWORD_LENGTH = 8;

const PASSWORD_HINT = `At least ${MIN_PASSWORD_LENGTH} characters, with a letter and a digit.`;

// \p{L} is a letter in any alphabet, so a Cyrillic password counts too.
const LETTER_PATTERN = /\p{L}/u;

const DIGIT_PATTERN = /\d/;

const TABS: TabItem<Tab>[] = [
  { id: 'signup', label: 'Sign up' },
  { id: 'login', label: 'Log in' },
];

export default function Register() {
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<Tab>(
    searchParams.get('tab') === 'login' ? 'login' : 'signup'
  );

  return (
    <main className="grid min-h-svh bg-white font-display text-ink-950 lg:grid-cols-[1.1fr_1fr]">
      <ShowcasePanel />

      <section className="flex flex-col px-6 py-6 sm:px-12 lg:px-16">
        <Link to="/" className="flex w-fit items-center gap-2" aria-label="Library Community home">
          <LogoMark className="size-7" />
          <span className="text-lg font-medium tracking-tight">Library Community</span>
        </Link>

        <div className="flex flex-1 items-center justify-center py-12">
          <div className="w-full max-w-md">
            <Tabs label="Authentication" items={TABS} value={activeTab} onChange={setActiveTab} />

            <div
              role="tabpanel"
              id={tabPanelId(activeTab)}
              aria-labelledby={tabId(activeTab)}
              className="mt-10"
            >
              {activeTab === 'signup' ? <SignupForm /> : <LoginForm />}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

function ShowcasePanel() {
  return (
    <aside className="hidden flex-col items-center justify-center gap-8 overflow-hidden border-r border-line bg-dots px-12 py-10 lg:flex">
      <ReadingCircle className="max-h-[58svh] w-full max-w-[30rem]" />
      <div className="max-w-md text-center">
        <p className="text-2xl font-medium">Read together, learn deeper</p>
        <p className="mt-3 text-ink-700">
          Keep notes on the books you study, rate what they ask of you, and talk them through at
          the next meetup.
        </p>
      </div>
    </aside>
  );
}

function SignupForm() {
  const { form, onSubmit, registeredUser, bioLength, interests, setInterests } = useRegisterForm();
  const {
    register,
    formState: { errors, isSubmitting },
  } = form;
  const bioCounter = `${bioLength} / ${MAX_BIO_LENGTH}`;

  if (registeredUser) {
    return <Success>Welcome, {registeredUser.name}!</Success>;
  }

  return (
    <AuthForm
      heading={{ muted: 'Start your', strong: 'library' }}
      intro="Create an account to keep notes, rate books and join study circles."
      onSubmit={onSubmit}
      rootError={errors.root?.message}
      submitLabel={isSubmitting ? 'Creating account…' : 'Create account'}
      isSubmitting={isSubmitting}
    >
      <TextField
        label="Name"
        icon={<UserIcon className="size-4" />}
        placeholder="e.g. Ivan"
        hint={NAME_HINT}
        autoComplete="username"
        error={errors.name?.message}
        {...register('name', {
          required: 'Enter a name',
          maxLength: {
            value: MAX_NAME_LENGTH,
            message: `Use up to ${MAX_NAME_LENGTH} letters`,
          },
          pattern: {
            value: NAME_PATTERN,
            message: 'Use only letters, without spaces, digits or symbols',
          },
        })}
      />
      <TextField
        label="Email"
        type="email"
        icon={<EnvelopeIcon className="size-4" />}
        placeholder="e.g. ivan@example.com"
        autoComplete="email"
        error={errors.email?.message}
        {...register('email', {
          required: 'Enter an email',
          pattern: { value: EMAIL_PATTERN, message: 'Enter an email address, like ivan@example.com' },
        })}
      />
      <PasswordField
        label="Password"
        icon={<LockClosedIcon className="size-4" />}
        placeholder="Choose a password"
        hint={PASSWORD_HINT}
        autoComplete="new-password"
        error={errors.password?.message}
        {...register('password', {
          required: 'Enter a password',
          minLength: {
            value: MIN_PASSWORD_LENGTH,
            message: `Use at least ${MIN_PASSWORD_LENGTH} characters`,
          },
          validate: { hasLetter, hasDigit },
        })}
      />
      <fieldset className="mt-2 flex flex-col gap-5 border-t border-line pt-6">
        <legend className="float-left mb-1 text-base font-medium text-ink-950">
          About you <span className="font-normal text-ink-400">(optional)</span>
        </legend>
        <TextAreaField
          label="Bio"
          rows={3}
          maxLength={MAX_BIO_LENGTH}
          placeholder="What you read, and what you read it for"
          hint="Other readers see it on your profile."
          counter={bioCounter}
          error={errors.bio?.message}
          {...register('bio')}
        />
        <InterestsField names={interests} onChange={setInterests} error={errors.interests?.message} />
      </fieldset>
    </AuthForm>
  );

  function hasLetter(password: string) {
    return LETTER_PATTERN.test(password) || 'Add a letter';
  }

  function hasDigit(password: string) {
    return DIGIT_PATTERN.test(password) || 'Add a digit';
  }
}

function LoginForm() {
  const { form, onSubmit } = useSigninForm();
  const {
    register,
    formState: { errors, isSubmitting },
  } = form;

  return (
    <AuthForm
      heading={{ muted: 'Welcome back,', strong: 'reader' }}
      intro="Log in to pick up where you left off."
      onSubmit={onSubmit}
      rootError={errors.root?.message}
      submitLabel={isSubmitting ? 'Logging in…' : 'Log in'}
      isSubmitting={isSubmitting}
    >
      <TextField
        label="Name"
        icon={<UserIcon className="size-4" />}
        placeholder="Your name"
        autoComplete="username"
        error={errors.name?.message}
        {...register('name', { required: 'Enter a name' })}
      />
      <PasswordField
        label="Password"
        icon={<LockClosedIcon className="size-4" />}
        placeholder="Your password"
        autoComplete="current-password"
        error={errors.password?.message}
        {...register('password', { required: 'Enter a password' })}
      />
    </AuthForm>
  );
}

function AuthForm({
  heading,
  intro,
  onSubmit,
  rootError,
  submitLabel,
  isSubmitting,
  children,
}: AuthFormProps) {
  return (
    <>
      <h1 className="text-4xl leading-tight tracking-tight">
        <span className="text-neutral-400">{heading.muted}</span> {heading.strong}
      </h1>
      <p className="mt-3 text-ink-700">{intro}</p>

      <form className="mt-8 flex flex-col gap-5" onSubmit={onSubmit} noValidate>
        {children}

        {rootError && <ErrorAlert>{rootError}</ErrorAlert>}

        <Button type="submit" size="lg" disabled={isSubmitting} className="mt-3 w-full">
          {submitLabel}
        </Button>
      </form>
    </>
  );
}

function Success({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col items-center text-center">
      <span className="grid size-16 place-items-center rounded-2xl bg-white shadow-tile">
        <span className="grid size-10 place-items-center rounded-xl bg-linear-to-b from-gold-300 to-gold-500 text-ink-950">
          <CheckIcon className="size-5" />
        </span>
      </span>
      <p className="mt-6 text-2xl font-medium">{children}</p>
      <ButtonLink to="/" variant="secondary" className="mt-8">
        Go to the home page
      </ButtonLink>
    </div>
  );
}

type Tab = 'signup' | 'login';

type AuthFormProps = {
  heading: { muted: string; strong: string };
  intro: string;
  onSubmit: FormEventHandler<HTMLFormElement>;
  rootError?: string;
  submitLabel: string;
  isSubmitting: boolean;
  children: ReactNode;
};
