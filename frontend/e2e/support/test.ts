import { test as base } from '@playwright/test';
import { Navbar } from './navbar';
import { ProfilePage } from './profile-page';
import { ReaderPage } from './reader-page';
import { RegisterPage } from './register-page';

export { expect } from '@playwright/test';

export const test = base.extend<{
  registerPage: RegisterPage;
  navbar: Navbar;
  profilePage: ProfilePage;
  readerPage: ReaderPage;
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
});
