import type { Page } from '@playwright/test';
import { open } from './open';

/** A book's page, `/books/:openLibraryKey`, with its reviews, as a user sees it. */
export class BookPage {
  constructor(readonly page: Page) {}

  goto(openLibraryKey: string) {
    return open(this.page, `/books/${openLibraryKey}`);
  }

  get heading() {
    return this.page.getByRole('heading', { level: 1 });
  }

  get reviewButton() {
    return this.page.getByRole('button', { name: /^(Leave a review|Edit your review)/ });
  }

  get reviewDialog() {
    return this.page.getByRole('dialog');
  }

  get reviews() {
    return this.page.getByRole('region', { name: 'Reviews' });
  }

  /** The review of the reader with this name. */
  review(reviewerName: string) {
    return this.reviews
      .getByRole('article')
      .filter({ has: this.page.getByRole('link', { name: reviewerName, exact: true }) });
  }

  /** Opens the review's form, gives the overall score, writes the text and submits. */
  async saveReview(overall: number, text: string) {
    await this.reviewButton.click();
    await this.reviewDialog
      .getByRole('group', { name: 'Overall (required)' })
      .getByText(String(overall), { exact: true })
      .click();
    await this.reviewDialog.getByRole('textbox', { name: 'Your review (optional)' }).fill(text);
    await this.reviewDialog.getByRole('button', { name: 'Submit' }).click();
  }
}
