import type { BookReview, Credentials, Registration, SocialLinks } from '~/api/generated';
import type { PostDraft } from '~/features/post-editor/post-draft.storage';

/** The password of every demo reader, from apps/core-service/src/db/demo-data/readers.ts. */
const DEMO_PASSWORD = 'reader123';

/** A demo reader: compose.demo.yaml loads them with the demo data. */
export const SAMPLE_CREDENTIALS: Credentials = { name: 'ivan', password: DEMO_PASSWORD };

/** Matches only a demo reader's password. A deleted demo reader is seeded again at the next start. */
export const SAMPLE_PASSWORD_CONFIRMATION = DEMO_PASSWORD;

/** A new name each time, so that the sample signs up more than once. Names take only letters. */
export function makeSampleRegistration(): Registration {
  const name = `reader${randomLetters(6)}`;
  return { name, email: `${name}@example.com`, password: 'sample123' };
}

export const SAMPLE_BIO =
  'Backend developer who reads about software design on the way to work. I keep notes on every chapter and like to compare them with what other readers took from the same book.';

/** Tags of the tags seed. */
export const SAMPLE_INTERESTS = ['Software engineering', 'Testing', 'Software architecture'];

export const SAMPLE_SOCIAL_LINKS: SocialLinks = {
  linkedin: 'https://www.linkedin.com/in/sample-reader',
  x: 'https://x.com/sample_reader',
};

export const SAMPLE_COMMENT =
  'Thanks for the notes! The chapter on naming changed how I review code too.';

export const SAMPLE_REVIEW: Pick<BookReview, 'scores' | 'text'> = {
  scores: { overall: 4, difficulty: 3, depth: 4, relevance: 5, applicability: 4, timeliness: 3 },
  text: 'Clear examples and short chapters. Some of the tools are dated, but the ideas still hold.',
};

export const SAMPLE_POST_DRAFT: PostDraft = {
  title: 'What a book on clean code taught me about naming',
  summary: 'Three habits from the book that I still use every day.',
  body: [
    '## Names first',
    '',
    'When a name says what a function does, the code needs **fewer comments**.',
    '',
    '- Name a function after what it returns.',
    '- Keep one word for one idea.',
    '- Rename as soon as the meaning changes.',
    '',
    '> Clean code reads like well-written prose.',
    '',
    'More examples are on [Refactoring Guru](https://refactoring.guru).',
  ].join('\n'),
  tags: ['Software engineering', 'Testing'],
  book: null,
  visibility: 'public',
  cover: { type: 'none' },
};

export const SAMPLE_LINK_URL = 'https://example.com';

function randomLetters(count: number) {
  const letters = 'abcdefghijklmnopqrstuvwxyz';
  return Array.from({ length: count }, () => letters[randomIndex(letters.length)]).join('');
}

function randomIndex(length: number) {
  return Math.floor(Math.random() * length);
}
