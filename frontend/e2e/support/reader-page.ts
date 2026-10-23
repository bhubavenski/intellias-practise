import type { Page } from '@playwright/test';
import { open } from './open';

/** Another reader's profile, `/users/:id`, as a user sees it. */
export class ReaderPage {
  constructor(readonly page: Page) {}

  goto(id: number) {
    return open(this.page, `/users/${id}`);
  }

  get heading() {
    return this.page.getByRole('heading', { level: 1 });
  }

  /** The section with the reader's name, under the cover. */
  get overview() {
    return this.page.locator('section', { has: this.heading });
  }

  get followButton() {
    return this.overview.getByRole('button', { name: /^Follow/ });
  }

  /** The number of a stat under the reader's name, such as their followers. */
  stat(label: 'Posts' | 'Followers' | 'Following' | 'Likes') {
    return this.overview
      .locator('div:has(> dt)')
      .filter({ has: this.page.getByRole('term').filter({ hasText: label }) })
      .getByRole('definition');
  }

  get interests() {
    return this.page.getByRole('region', { name: 'Interests' });
  }

  openAbout() {
    return this.page.getByRole('tab', { name: 'About' }).click();
  }
}
