import type { Page } from '@playwright/test';
import { open } from './open';

type Tab = 'For you' | 'Trending';

/** The feed, `/feed`, as a user sees it. */
export class FeedPage {
  constructor(readonly page: Page) {}

  goto(path = '/feed') {
    return open(this.page, path);
  }

  tab(name: Tab) {
    return this.page.getByRole('tab', { name });
  }

  get postTitles() {
    return this.page.getByRole('main').getByRole('article').getByRole('heading', { level: 2 });
  }

  /** The card of the post with this title. */
  post(title: string) {
    return this.page
      .getByRole('main')
      .getByRole('article')
      .filter({ has: this.page.getByRole('heading', { name: title, exact: true }) });
  }

  async search(query: string) {
    const field = this.page.getByRole('searchbox', { name: 'Search posts' });
    await field.fill(query);
    await field.press('Enter');
  }
}
