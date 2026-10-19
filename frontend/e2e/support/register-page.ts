import type { Page } from '@playwright/test';
import type { Credentials, Registration } from './api';
import { open } from './open';

type Tab = 'Sign up' | 'Log in';

/** The sign-up and log-in page, `/register`, as a user sees it. */
export class RegisterPage {
  constructor(readonly page: Page) {}

  goto(path = '/register') {
    return open(this.page, path);
  }

  tab(name: Tab) {
    return this.page.getByRole('tab', { name });
  }

  get heading() {
    return this.page.getByRole('heading', { level: 1 });
  }

  get name() {
    return this.page.getByLabel('Name', { exact: true });
  }

  get email() {
    return this.page.getByLabel('Email', { exact: true });
  }

  get password() {
    return this.page.getByLabel('Password', { exact: true });
  }

  get showcase() {
    return this.page.getByRole('complementary');
  }

  get alert() {
    return this.page.getByRole('alert');
  }

  get signUpButton() {
    return this.page.getByRole('button', { name: 'Create account' });
  }

  get logInButton() {
    return this.page.getByRole('button', { name: 'Log in' });
  }

  async signUp({ name, email, password }: Registration) {
    await this.name.fill(name);
    await this.email.fill(email);
    await this.password.fill(password);
    await this.signUpButton.click();
  }

  async logIn({ name, password }: Credentials) {
    await this.name.fill(name);
    await this.password.fill(password);
    await this.logInButton.click();
  }
}
