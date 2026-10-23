import { createPost, createSignedInUser, createUser, followUser } from '../support/api';
import { open } from '../support/open';
import { expect, test } from '../support/test';

test.describe('Post page', () => {
  test('keeps the like of the post after a reload', async ({ page, request, postPage }) => {
    const author = await createUser(request);
    const postId = await createPost(request, author, { title: 'Like this one' });
    await createSignedInUser(page);
    await postPage.goto(postId);

    await postPage.likeButton.click();
    await expect(postPage.likeButton).toHaveAttribute('aria-pressed', 'true');
    await page.reload();

    await expect(postPage.likeButton).toHaveAttribute('aria-pressed', 'true');
    await expect(postPage.likeButton).toHaveText('1');
  });

  test("reposts the post, which then shows among the reposter's posts", async ({
    page,
    request,
    postPage,
    profilePage,
  }) => {
    const author = await createUser(request);
    const postId = await createPost(request, author, { title: 'Repost this one' });
    await createSignedInUser(page);
    await postPage.goto(postId);

    await postPage.repostButton.click();
    await expect(postPage.repostButton).toHaveText('Reposted');
    await profilePage.goto();

    await expect(page.getByRole('heading', { name: 'Repost this one' })).toBeVisible();
  });

  test.describe('visibility', () => {
    test('shows a post for followers only to a follower of its author', async ({
      page,
      request,
      postPage,
    }) => {
      const author = await createUser(request);
      const postId = await createPost(request, author, {
        title: 'Only for followers',
        visibility: 'followers',
      });
      const follower = await createSignedInUser(page);
      await followUser(request, follower, author);

      await postPage.goto(postId);

      await expect(postPage.heading).toHaveText('Only for followers');
      await expect(page.getByRole('main').getByText('Followers', { exact: true })).toBeVisible();
    });

    test("tells a reader who doesn't follow the author that a post for followers doesn't exist", async ({
      page,
      request,
      postPage,
    }) => {
      const author = await createUser(request);
      const postId = await createPost(request, author, {
        title: 'Only for followers',
        visibility: 'followers',
      });
      await createSignedInUser(page);

      await postPage.goto(postId);

      await expect(page.getByText("This post doesn't exist, or you can't see it.")).toBeVisible();
      await expect(postPage.heading).toBeHidden();
    });
  });

  test.describe("the user's own post", () => {
    test('saves an edit of the title, and shows it on the post page', async ({
      page,
      request,
      postPage,
    }) => {
      const author = await createSignedInUser(page);
      const postId = await createPost(request, author, { title: 'First title' });
      await postPage.goto(postId);

      await postPage.editLink.click();
      await expect(page).toHaveURL(`/posts/${postId}/edit`);
      await page.getByRole('textbox', { name: 'Title' }).fill('Second title');
      await page.getByRole('button', { name: 'Save' }).click();

      await expect(page).toHaveURL(`/posts/${postId}`);
      await expect(postPage.heading).toHaveText('Second title');
    });

    test("deletes the post, and goes to the profile's posts", async ({
      page,
      request,
      postPage,
    }) => {
      const author = await createSignedInUser(page);
      const postId = await createPost(request, author, { title: 'Delete me' });
      await postPage.goto(postId);

      await postPage.deleteButton.click();
      await postPage.deleteDialog.getByRole('button', { name: 'Delete' }).click();

      await expect(page).toHaveURL('/profile?tab=posts');
      await open(page, `/posts/${postId}`);
      await expect(page.getByText("This post doesn't exist, or you can't see it.")).toBeVisible();
    });
  });

  test("offers no edit or delete on another reader's post", async ({ page, request, postPage }) => {
    const author = await createUser(request);
    const postId = await createPost(request, author, { title: 'Not yours' });
    await createSignedInUser(page);

    await postPage.goto(postId);

    await expect(postPage.heading).toHaveText('Not yours');
    await expect(postPage.editLink).toBeHidden();
    await expect(postPage.deleteButton).toBeHidden();
  });
});
