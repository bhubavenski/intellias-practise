import { createPost, createSignedInUser } from '../support/api';
import { expectNoHorizontalOverflow } from '../support/layout';
import { open } from '../support/open';
import { test } from '../support/test';

/** A word longer than any line, which only wraps if the page breaks it. */
const LONG_WORD = 'a'.repeat(140);

const LONG_POST = {
  title: LONG_WORD,
  summary: `In short: ${LONG_WORD}`,
  body: [
    `# ${LONG_WORD}`,
    `A paragraph with ${LONG_WORD} in it.`,
    `- ${LONG_WORD}`,
    `> ${LONG_WORD}`,
    `[${LONG_WORD}](https://example.com/${LONG_WORD})`,
    '```',
    LONG_WORD,
    '```',
  ].join('\n\n'),
};

const WINDOWS = [
  { name: 'desktop', size: { width: 1440, height: 900 } },
  { name: 'phone', size: { width: 390, height: 844 } },
];

for (const { name, size } of WINDOWS) {
  test.describe(`Pages with long words in a ${name} window`, () => {
    test.use({ viewport: size });

    test("don't scroll sideways on the post page", async ({ page }) => {
      const user = await createSignedInUser(page);
      const postId = await createPost(page.request, user, LONG_POST);

      await open(page, `/posts/${postId}`);

      await expectNoHorizontalOverflow(page);
    });

    test("don't scroll sideways on the Posts tab of the profile", async ({ page }) => {
      const user = await createSignedInUser(page);
      await createPost(page.request, user, LONG_POST);
      await createPost(page.request, user, { title: 'No summary', body: LONG_WORD });
      await open(page, '/profile');

      await page.getByRole('tab', { name: 'Posts' }).click();
      await page.getByRole('heading', { name: 'No summary' }).waitFor();

      await expectNoHorizontalOverflow(page);
    });

    test("don't scroll sideways in the post editor, nor in its preview", async ({ page }) => {
      await createSignedInUser(page);
      await open(page, '/posts/new');
      await page.getByRole('textbox', { name: 'Title' }).fill(LONG_WORD);
      await page.getByRole('textbox', { name: 'Summary' }).fill(LONG_WORD);
      await page.getByRole('textbox', { name: 'Body' }).click();
      await page.keyboard.type(`${LONG_WORD} ${LONG_WORD}`);

      await expectNoHorizontalOverflow(page);
      await page.getByRole('button', { name: 'Preview' }).click();
      await expectNoHorizontalOverflow(page);
    });
  });
}
