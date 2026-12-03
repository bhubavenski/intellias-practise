import { test as base } from '@playwright/test';
import { BookPage } from './book-page';
import { FeedPage } from './feed-page';
import { Navbar } from './navbar';
import { PostPage } from './post-page';
import { ProfilePage } from './profile-page';
import { ReaderPage } from './reader-page';
import { RegisterPage } from './register-page';

export { expect } from '@playwright/test';

export const test = base.extend<{
  registerPage: RegisterPage;
  navbar: Navbar;
  profilePage: ProfilePage;
  readerPage: ReaderPage;
  feedPage: FeedPage;
  postPage: PostPage;
  bookPage: BookPage;
}>({
  registerPage: async ({ page }, use) => {
    await use(new RegisterPage(page));
  },
  navbar: async ({ page }, use) => {
    await use(new Navbar(page));
  },
  profilePage: async ({ page }, use) => {
    await use(new ProfilePage(page));
  },
  readerPage: async ({ page }, use) => {
    await use(new ReaderPage(page));
  },
  feedPage: async ({ page }, use) => {
    await use(new FeedPage(page));
  },
  postPage: async ({ page }, use) => {
    await use(new PostPage(page));
  },
  bookPage: async ({ page }, use) => {
    await use(new BookPage(page));
  },
});
