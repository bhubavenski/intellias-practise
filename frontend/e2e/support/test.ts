import { test as base } from '@playwright/test';
import { RegisterPage } from './register-page';

export { expect } from '@playwright/test';

export const test = base.extend<{ registerPage: RegisterPage }>({
  registerPage: async ({ page }, use) => {
    await use(new RegisterPage(page));
  },
});
