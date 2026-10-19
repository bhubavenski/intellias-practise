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

  get interests() {
    return this.page.getByRole('region', { name: 'Interests' });
  }

  get socialLinks() {
    return this.page.getByRole('region', { name: 'Social links' });
  }
}
