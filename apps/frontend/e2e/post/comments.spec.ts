import { addComment, createPost, createSignedInUser, createUser } from '../support/api';
import { expect, test } from '../support/test';

test.describe('Comments on a post', () => {
  test('adds a comment, which shows with the count after a reload', async ({
    page,
    request,
    postPage,
  }) => {
    const author = await createUser(request);
    const postId = await createPost(request, author, { title: 'Talk about it' });
    const commenter = await createSignedInUser(page);
    await postPage.goto(postId);

    await postPage.addComment('The chapter on names is the best one.');
    await expect(postPage.comment('The chapter on names is the best one.')).toBeVisible();
    await page.reload();

    await expect(postPage.comments.getByRole('heading', { level: 2 })).toHaveText('Comments (1)');
    const comment = postPage.comment('The chapter on names is the best one.');
    await expect(comment.getByRole('link', { name: commenter.name })).toBeVisible();
  });

  test('replies to a comment, and shows the reply under it after a reload', async ({
    page,
    request,
    postPage,
  }) => {
    const author = await createUser(request);
    const postId = await createPost(request, author, { title: 'Talk about it' });
    await addComment(request, author, postId, 'What did you think?');
    await createSignedInUser(page);
    await postPage.goto(postId);

    await postPage.reply('What did you think?', 'It changed how I name things.');
    await expect(postPage.comment('It changed how I name things.')).toBeVisible();
    await page.reload();

    const thread = postPage.comment('What did you think?');
    await thread.getByRole('button', { name: 'See 1 Reply' }).click();
    await expect(thread.getByText('It changed how I name things.')).toBeVisible();
  });

  test("keeps the like of another reader's comment after a reload", async ({
    page,
    request,
    postPage,
  }) => {
    const author = await createUser(request);
    const postId = await createPost(request, author, { title: 'Talk about it' });
    await addComment(request, author, postId, 'Like this comment.');
    await createSignedInUser(page);
    await postPage.goto(postId);
    const likeButton = postPage.comment('Like this comment.').getByRole('button', { name: 'Like' });

    await likeButton.click();
    await expect(likeButton).toHaveAttribute('aria-pressed', 'true');
    await page.reload();

    await expect(likeButton).toHaveAttribute('aria-pressed', 'true');
    await expect(likeButton).toHaveText('1');
  });

  test.describe("the user's own comment", () => {
    test('saves an edit of the text, and shows it after a reload', async ({
      page,
      request,
      postPage,
    }) => {
      const author = await createUser(request);
      const postId = await createPost(request, author, { title: 'Talk about it' });
      const commenter = await createSignedInUser(page);
      await addComment(request, commenter, postId, 'Firts thought.');
      await postPage.goto(postId);

      await postPage.chooseCommentAction('Firts thought.', 'Edit');
      await page.getByRole('textbox', { name: 'Edit your comment' }).fill('First thought.');
      await page.getByRole('button', { name: 'Save' }).click();
      await expect(postPage.comment('First thought.')).toBeVisible();
      await page.reload();

      await expect(postPage.comment('First thought.')).toBeVisible();
      await expect(page.getByText('Firts thought.')).toBeHidden();
    });

    test('deletes the comment with its reply, and the count drops to 0', async ({
      page,
      request,
      postPage,
    }) => {
      const author = await createUser(request);
      const postId = await createPost(request, author, { title: 'Talk about it' });
      const commenter = await createSignedInUser(page);
      await addComment(request, commenter, postId, 'Delete this.');
      await postPage.goto(postId);
      await postPage.reply('Delete this.', 'A reply that goes with it.');
      await expect(postPage.comments.getByRole('heading', { level: 2 })).toHaveText('Comments (2)');

      await postPage.chooseCommentAction('Delete this.', 'Delete');
      await postPage.deleteDialog.getByRole('button', { name: 'Delete' }).click();

      await expect(postPage.comments.getByRole('heading', { level: 2 })).toHaveText('Comments (0)');
      await page.reload();
      await expect(
        postPage.comments.getByText('No comments yet. Be the first to write one.')
      ).toBeVisible();
    });
  });

  test("offers no edit or delete on another reader's comment", async ({
    page,
    request,
    postPage,
  }) => {
    const author = await createUser(request);
    const postId = await createPost(request, author, { title: 'Talk about it' });
    await addComment(request, author, postId, 'Not yours.');
    await createSignedInUser(page);

    await postPage.goto(postId);

    const comment = postPage.comment('Not yours.');
    await expect(comment).toBeVisible();
    await expect(
      comment.getByRole('button', { name: 'More actions for your comment' })
    ).toBeHidden();
  });
});
