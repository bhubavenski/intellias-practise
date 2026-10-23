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

  /** The section with the user's name, under the banner. */
  get profileSection() {
    return this.page.locator('section', { has: this.heading });
  }

  get password() {
    return this.page.getByLabel('Password', { exact: true });
  }

  get deleteButton() {
    return this.page.getByRole('button', { name: 'Delete account' });
  }

  get alert() {
    return this.page.getByRole('main').getByRole('alert');
  }

  get interests() {
    return this.page.getByRole('region', { name: 'Interests' });
  }

  get socialLinks() {
    return this.page.getByRole('region', { name: 'Social links' });
  }

  /** The number of users followed, a button that opens their list. */
  get followingButton() {
    return this.profileSection.getByRole('button', { name: /^Following:/ });
  }

  get followingDialog() {
    return this.page.getByRole('dialog', { name: 'Following' });
  }

  /** Opens the interests' form, types each query and chooses its option, and saves. */
  async saveInterests(choices: { query: string; option: string }[]) {
    await this.openSettings();
    await this.page.getByRole('button', { name: 'Edit Interests' }).click();
    const field = this.page.getByRole('combobox', { name: 'Topics' });
    for (const { query, option } of choices) {
      await field.fill(query);
      await this.page.getByRole('option', { name: option, exact: true }).click();
    }
    await this.page.getByRole('button', { name: 'Save' }).click();
  }

  /** Opens the Settings tab, with the sections to edit and deleting the account. */
  openSettings() {
    return this.page.getByRole('tab', { name: 'Settings' }).click();
  }

  /** Opens the social links' form, fills in the given fields and saves. */
  async saveSocialLinks(links: { linkedin?: string; x?: string }) {
    await this.openSettings();
    await this.page.getByRole('button', { name: 'Edit Social links' }).click();
    if (links.linkedin !== undefined) await this.page.getByLabel('LinkedIn').fill(links.linkedin);
    if (links.x !== undefined) await this.page.getByLabel('X', { exact: true }).fill(links.x);
    await this.page.getByRole('button', { name: 'Save' }).click();
  }

  async deleteAccount(password: string) {
    await this.openSettings();
    await this.password.fill(password);
    await this.deleteButton.click();
  }
}
