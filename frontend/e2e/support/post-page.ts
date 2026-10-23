import type { Page } from '@playwright/test';
import { open } from './open';

/** A post's page, `/posts/:id`, with its comments, as a user sees it. */
export class PostPage {
  constructor(readonly page: Page) {}

  goto(id: number) {
    return open(this.page, `/posts/${id}`);
  }

  get heading() {
    return this.page.getByRole('heading', { level: 1 });
  }

  /** The post's header: its title, author and date, and what can be done with it. */
  private get header() {
    return this.page.getByRole('main').locator('article > header');
  }

  get likeButton() {
    return this.header.getByRole('button', { name: 'Like' });
  }

  get repostButton() {
    return this.header.getByRole('button', { name: /^Repost/ });
  }

  get editLink() {
    return this.header.getByRole('link', { name: 'Edit' });
  }

  get deleteButton() {
    return this.header.getByRole('button', { name: 'Delete' });
  }

  get comments() {
    return this.page.getByRole('region', { name: /^Comments/ });
  }

  /** The comment or reply with this text; a comment holds its replies. */
  comment(text: string) {
    return this.comments
      .getByRole('listitem')
      .filter({ has: this.page.getByText(text, { exact: true }) })
      .last();
  }

  async addComment(text: string) {
    await this.comments.getByRole('textbox', { name: 'Write your comment' }).fill(text);
    await this.comments.getByRole('button', { name: 'Send' }).first().click();
  }

  async reply(commentText: string, text: string) {
    const comment = this.comment(commentText);
    await comment.getByRole('button', { name: 'Reply' }).click();
    await comment.getByRole('textbox', { name: 'Write your reply' }).fill(text);
    await comment.getByRole('button', { name: 'Send' }).click();
  }

  /** Opens the menu of the user's own comment and chooses `action`. */
  async chooseCommentAction(commentText: string, action: 'Edit' | 'Delete') {
    const comment = this.comment(commentText);
    // A comment's own menu comes before those of its replies.
    await comment.getByRole('button', { name: 'More actions for your comment' }).first().click();
    await this.page.getByRole('menuitem', { name: action }).click();
  }

  /** The dialog that asks before something is deleted. */
  get deleteDialog() {
    return this.page.getByRole('dialog');
  }
}
