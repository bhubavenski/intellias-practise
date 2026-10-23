import { createSignedInUser, createUser } from '../support/api';
import { open } from '../support/open';
import { expect, test } from '../support/test';

test.describe('Readers page', () => {
  test('finds a reader by their full name, and opens their profile from the card', async ({
    page,
    request,
    readerPage,
  }) => {
    const reader = await createUser(request);
    await createSignedInUser(page);
    await open(page, '/users');

    const search = page.getByRole('searchbox', { name: 'Search readers by name' });
    await search.fill(reader.name);
    await search.press('Enter');
    await page.getByRole('link', { name: reader.name, exact: true }).click();

    await expect(page).toHaveURL(`/users/${reader.id}`);
    await expect(readerPage.heading).toHaveText(reader.name);
  });
});
