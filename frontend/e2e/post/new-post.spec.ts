import { createSignedInUser, createUser, loseApiAnswer } from '../support/api';
import { open } from '../support/open';
import { expect, test } from '../support/test';

test.describe('New post page', () => {
  test('publishes what was written, and shows it on the post page', async ({ page }) => {
    await createSignedInUser(page);
    await open(page, '/posts/new');

    await page.getByRole('textbox', { name: 'Title' }).fill('Finished Clean Code');
    await page.getByRole('textbox', { name: 'Body' }).click();
    await page.keyboard.type('/h2');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Names');
    await page.keyboard.press('Enter');
    await page.keyboard.type('They take time.');
    await page.getByRole('button', { name: 'Publish' }).click();

    await expect(page).toHaveURL(/\/posts\/\d+$/);
    const article = page.getByRole('article');
    await expect(article.getByRole('heading', { level: 1 })).toHaveText('Finished Clean Code');
    await expect(article.getByRole('heading', { level: 3 })).toHaveText('Names');
    await expect(article.getByText('They take time.')).toBeVisible();
  });

  test('publishes a post for followers only, and marks it so on the post page', async ({
    page,
  }) => {
    await createSignedInUser(page);
    await open(page, '/posts/new');

    await page.getByRole('textbox', { name: 'Title' }).fill('Only for my followers');
    await page.getByRole('button', { name: /^Who sees it/ }).click();
    await page.getByRole('option', { name: 'Followers' }).click();
    await page.getByRole('button', { name: 'Publish' }).click();

    await expect(page).toHaveURL(/\/posts\/\d+$/);
    await expect(page.getByRole('article').getByText('Followers', { exact: true })).toBeVisible();
  });

  test('publishes the post once when the answer to Publish was lost, and says it was already published', async ({
    page,
    profilePage,
  }) => {
    await createSignedInUser(page);
    await loseApiAnswer(page, '/posts');
    await open(page, '/posts/new');
    await page.getByRole('textbox', { name: 'Title' }).fill('Published only once');
    await page.getByRole('button', { name: 'Publish' }).click();
    await expect(page.getByText("Can't reach the server. Check your connection.")).toBeVisible();

    await page.getByRole('button', { name: 'Publish' }).click();

    await expect(page).toHaveURL(/\/posts\/\d+$/);
    await expect(
      page.getByText(
        'This post was already published. To change it, find it among your posts and choose Edit.'
      )
    ).toBeVisible();
    await profilePage.goto();
    await expect(page.getByRole('heading', { name: 'Published only once' })).toHaveCount(1);
  });

  test('comes back to the editor from "Create Post" after logging in', async ({
    page,
    request,
    navbar,
    registerPage,
  }) => {
    const user = await createUser(request);
    await open(page, '/');

    await navbar.createPostLink.click();
    await registerPage.logIn(user);

    await expect(page).toHaveURL('/posts/new');
    await expect(page.getByRole('textbox', { name: 'Title' })).toBeVisible();
  });
});
