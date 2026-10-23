import { createSignedInUser, saveBookReview } from '../support/api';
import { open } from '../support/open';
import { expect, test } from '../support/test';

/** A book of the catalog's seed, so that every database has it. */
const CLEAN_CODE = { openLibraryKey: 'OL17618370W', title: 'Clean Code' };

test.describe('Library page', () => {
  test('searches the catalog for a title, and lists the matching books at /books', async ({
    page,
  }) => {
    await createSignedInUser(page);
    await open(page, '/library');

    await page.getByRole('searchbox', { name: 'Title or author' }).fill(CLEAN_CODE.title);
    await page.getByRole('button', { name: 'Search' }).click();

    await expect(page).toHaveURL('/books?query=Clean+Code');
    await expect(page.getByRole('link', { name: CLEAN_CODE.title, exact: true })).toBeVisible();
  });

  test('opens the books of an area from its card', async ({ page }) => {
    await createSignedInUser(page);
    await open(page, '/library');

    await page.getByRole('link', { name: 'Testing', exact: true }).click();

    await expect(page).toHaveURL('/books?area=testing');
    await expect(page.getByRole('combobox', { name: 'Area' })).toHaveValue('testing');
  });
});

test.describe('Book page', () => {
  test('opens from its tile in the book list', async ({ page, bookPage }) => {
    await createSignedInUser(page);
    await open(page, '/books?query=Clean+Code');

    await page.getByRole('link', { name: CLEAN_CODE.title, exact: true }).click();

    await expect(page).toHaveURL(`/books/${CLEAN_CODE.openLibraryKey}`);
    await expect(bookPage.heading).toHaveText(CLEAN_CODE.title);
  });

  test("saves the user's review, and shows it among the reviews after a reload", async ({
    page,
    bookPage,
  }) => {
    const user = await createSignedInUser(page);
    await bookPage.goto(CLEAN_CODE.openLibraryKey);

    await bookPage.saveReview(4, 'Names matter more than I thought.');
    await expect(bookPage.reviewDialog).toBeHidden();
    await page.reload();

    await expect(bookPage.review(user.name)).toContainText('Names matter more than I thought.');
    await expect(bookPage.reviewButton).toHaveText('Edit your review');
  });

  test("deletes the user's review", async ({ page, request, bookPage }) => {
    const user = await createSignedInUser(page);
    await saveBookReview(request, user, CLEAN_CODE.openLibraryKey, 5);
    await bookPage.goto(CLEAN_CODE.openLibraryKey);

    await bookPage.reviewButton.click();
    await bookPage.reviewDialog.getByRole('button', { name: 'Delete review' }).click();

    await expect(bookPage.reviewDialog).toBeHidden();
    await expect(bookPage.reviewButton).toHaveText('Leave a review');
    await expect(bookPage.review(user.name)).toBeHidden();
  });

  test('starts a post with the book chosen in the editor', async ({ page, bookPage }) => {
    await createSignedInUser(page);
    await bookPage.goto(CLEAN_CODE.openLibraryKey);

    await page.getByRole('link', { name: 'Create a post' }).click();

    await expect(page.getByRole('textbox', { name: 'Title' })).toBeVisible();
    await expect(page.getByRole('button', { name: `Remove ${CLEAN_CODE.title}` })).toBeVisible();
  });
});
