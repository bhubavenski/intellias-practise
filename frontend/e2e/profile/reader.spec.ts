import {
  createSignedInUser,
  createUser,
  followUser,
  saveInterests,
  saveSocialLinks,
  uniqueName,
} from '../support/api';
import { expect, test } from '../support/test';

test.describe("Another reader's profile", () => {
  test('shows the reader and their links to a signed-in user, and their interests in About, read-only', async ({
    page,
    request,
    readerPage,
  }) => {
    const topic = `Ethics of ${uniqueName()}`;
    const reader = await createUser(request);
    await saveInterests(request, reader, [topic]);
    await saveSocialLinks(request, reader, { linkedin: null, x: 'https://x.com/a_reader' });
    await createSignedInUser(page);

    await readerPage.goto(reader.id);

    await expect(readerPage.heading).toHaveText(reader.name);
    await expect(readerPage.overview.getByRole('link', { name: 'X' })).toHaveAttribute(
      'href',
      'https://x.com/a_reader'
    );
    await readerPage.openAbout();
    await expect(readerPage.interests.getByRole('listitem')).toHaveText([topic]);
    await expect(page.getByRole('button', { name: /^Edit/ })).toHaveCount(0);
  });

  test.describe('following', () => {
    test('follows the reader, counts the follower, and still shows "Following" after a reload', async ({
      page,
      request,
      readerPage,
    }) => {
      const reader = await createUser(request);
      await createSignedInUser(page);
      await readerPage.goto(reader.id);

      await readerPage.followButton.click();
      await expect(readerPage.followButton).toHaveText('Following');
      await expect(readerPage.stat('Followers')).toHaveText('1');
      await page.reload();

      await expect(readerPage.followButton).toHaveText('Following');
      await expect(readerPage.stat('Followers')).toHaveText('1');
    });

    test('unfollows a followed reader from their profile', async ({
      page,
      request,
      readerPage,
    }) => {
      const reader = await createUser(request);
      const user = await createSignedInUser(page);
      await followUser(request, user, reader);
      await readerPage.goto(reader.id);

      await readerPage.followButton.click();
      await expect(readerPage.followButton).toHaveText('Follow');
      await page.reload();

      await expect(readerPage.followButton).toHaveText('Follow');
      await expect(readerPage.stat('Followers')).toHaveText('0');
    });
  });
});
