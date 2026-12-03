import {
  createPost,
  createSignedInUser,
  createUser,
  followUser,
  randomWord,
  repostPost,
} from '../support/api';
import { expect, test } from '../support/test';

test.describe('Feed page', () => {
  test.describe('For you', () => {
    test('shows the posts of the readers the user follows, and none of the others', async ({
      page,
      request,
      feedPage,
    }) => {
      const followed = await createUser(request);
      const other = await createUser(request);
      await createPost(request, followed, { title: 'Followed reader on names' });
      await createPost(request, other, { title: 'Other reader on names' });
      const viewer = await createSignedInUser(page);
      await followUser(request, viewer, followed);

      await feedPage.goto();

      await expect(feedPage.postTitles).toHaveText(['Followed reader on names']);
    });

    test("shows a followed reader's post for followers only, marked as such", async ({
      page,
      request,
      feedPage,
    }) => {
      const followed = await createUser(request);
      await createPost(request, followed, { title: 'For my followers', visibility: 'followers' });
      const viewer = await createSignedInUser(page);
      await followUser(request, viewer, followed);

      await feedPage.goto();

      await expect(
        feedPage.post('For my followers').getByText('Followers', { exact: true })
      ).toBeVisible();
    });

    test("shows a followed reader's repost under their name", async ({
      page,
      request,
      feedPage,
    }) => {
      const author = await createUser(request);
      const reposter = await createUser(request);
      const postId = await createPost(request, author, { title: 'Worth reposting' });
      await repostPost(request, reposter, postId);
      const viewer = await createSignedInUser(page);
      await followUser(request, viewer, reposter);

      await feedPage.goto();

      const card = feedPage.post('Worth reposting');
      await expect(card).toContainText(`${reposter.name} reposted`);
      await expect(card.getByRole('link', { name: author.name })).toBeVisible();
    });

    test('shows the posts of a reader once the user follows them from their profile', async ({
      page,
      request,
      readerPage,
      feedPage,
    }) => {
      const reader = await createUser(request);
      await createPost(request, reader, { title: 'Read after following' });
      await createSignedInUser(page);
      await readerPage.goto(reader.id);

      await readerPage.followButton.click();
      await expect(readerPage.followButton).toHaveText('Following');
      await feedPage.goto();

      await expect(feedPage.postTitles).toHaveText(['Read after following']);
    });

    test('links to Trending when the user follows nobody', async ({ page, feedPage }) => {
      await createSignedInUser(page);
      await feedPage.goto();

      await page.getByRole('button', { name: 'Trending' }).click();

      await expect(page).toHaveURL('/feed?tab=trending');
      await expect(feedPage.tab('Trending')).toHaveAttribute('aria-selected', 'true');
    });

    test('keeps the like of a post after a reload', async ({ page, request, feedPage }) => {
      const followed = await createUser(request);
      await createPost(request, followed, { title: 'Like me' });
      const viewer = await createSignedInUser(page);
      await followUser(request, viewer, followed);
      await feedPage.goto();
      const likeButton = feedPage.post('Like me').getByRole('button', { name: 'Like' });

      await likeButton.click();
      await expect(likeButton).toHaveAttribute('aria-pressed', 'true');
      await page.reload();

      await expect(likeButton).toHaveAttribute('aria-pressed', 'true');
      await expect(likeButton).toHaveText('1');
    });

    test('opens a post from its card', async ({ page, request, feedPage, postPage }) => {
      const followed = await createUser(request);
      const postId = await createPost(request, followed, { title: 'Open me' });
      const viewer = await createSignedInUser(page);
      await followUser(request, viewer, followed);
      await feedPage.goto();

      await feedPage.post('Open me').getByRole('link', { name: 'Open me' }).click();

      await expect(page).toHaveURL(`/posts/${postId}`);
      await expect(postPage.heading).toHaveText('Open me');
    });
  });

  test.describe('Trending', () => {
    test('finds a new public post by a word of its title, and keeps the search after a reload', async ({
      page,
      request,
      feedPage,
    }) => {
      const word = randomWord();
      const author = await createUser(request);
      await createPost(request, author, { title: `Trending ${word}` });
      await createSignedInUser(page);
      await feedPage.goto('/feed?tab=trending');

      await feedPage.search(word);
      await expect(feedPage.postTitles).toHaveText([`Trending ${word}`]);
      await page.reload();

      await expect(page).toHaveURL(`/feed?tab=trending&query=${word}`);
      await expect(feedPage.postTitles).toHaveText([`Trending ${word}`]);
    });

    test('leaves out a post for followers only, even of a followed reader', async ({
      page,
      request,
      feedPage,
    }) => {
      const word = randomWord();
      const followed = await createUser(request);
      await createPost(request, followed, { title: `Hidden ${word}`, visibility: 'followers' });
      const viewer = await createSignedInUser(page);
      await followUser(request, viewer, followed);
      await feedPage.goto('/feed?tab=trending');

      await feedPage.search(word);

      await expect(page.getByText('No posts match')).toBeVisible();
    });
  });
});
