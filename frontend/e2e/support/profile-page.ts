import type { Page } from '@playwright/test';
import { open } from './open';

/** The profile page, `/profile`, as a user sees it. */
export class ProfilePage {
  constructor(readonly page: Page) {}

  goto() {
    return open(this.page, '/profile');
  }

  get heading() {
    return this.page.getByRole('heading', { level: 1 });
  }

  get logOutButton() {
    return this.page.getByRole('main').getByRole('button', { name: 'Log out' });
  }
}
