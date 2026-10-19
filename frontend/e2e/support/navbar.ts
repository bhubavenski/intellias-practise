import type { Page } from '@playwright/test';

/** The navbar at the top of the app's pages, as a user sees it. */
export class Navbar {
  constructor(readonly page: Page) {}

  private get banner() {
    return this.page.getByRole('banner');
  }

  get signInLink() {
    return this.banner.getByRole('link', { name: 'Sign in' });
  }

  get joinLink() {
    return this.banner.getByRole('link', { name: 'Join the community' });
  }

  get createPostLink() {
    return this.banner.getByRole('link', { name: 'Create Post' });
  }

  get profileLink() {
    return this.banner.getByRole('link', { name: 'Profile' });
  }

  get logOutButton() {
    return this.banner.getByRole('button', { name: 'Log out' });
  }

  get alert() {
    return this.banner.getByRole('alert');
  }
}
