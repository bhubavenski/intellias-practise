import { createSignedInUser, createUser, saveSocialLinks } from '../support/api';
import { expect, test } from '../support/test';

test.describe("Another reader's profile", () => {
  test('shows the reader and their links to a signed-in user, read-only', async ({
    page,
    request,
    readerPage,
  }) => {
    const reader = await createUser(request);
    await saveSocialLinks(request, reader, { linkedin: null, x: 'https://x.com/a_reader' });
    await createSignedInUser(page);

    await readerPage.goto(reader.id);

    await expect(readerPage.heading).toHaveText(`Reader ${reader.name}`);
    await expect(readerPage.socialLinks.getByRole('link', { name: 'X' })).toHaveAttribute(
      'href',
      'https://x.com/a_reader'
    );
    await expect(page.getByRole('button', { name: /^Edit/ })).toHaveCount(0);
  });
});
