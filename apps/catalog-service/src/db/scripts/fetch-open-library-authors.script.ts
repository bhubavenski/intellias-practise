/**
 * Writes generated/open-library-authors.generated.json from Open Library's Subjects API: the authors of each
 * subject's works with the most editions. Run with `pnpm run db:fetch-authors`.
 */

import { logger } from '@library-community/service-lib';
import fs from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import {
  collectAuthors,
  subjectPageSchema,
  type SeedAuthor,
  type SubjectWork,
} from './open-library-authors.ts';

const OUT_FILE = new URL('../generated/open-library-authors.generated.json', import.meta.url);

/** The professional and study literature the community reads. */
const SUBJECTS = [
  'software_engineering',
  'computer_programming',
  'computer_science',
  'law',
  'management',
  'leadership',
  'economics',
  'mathematics',
  'physics',
  'psychology',
];

/** The most works the API returns at once. They come sorted by their number of editions. */
const WORKS_PER_SUBJECT = 1000;

/** Open Library asks clients to name themselves, and not to send their requests in bursts. */
const USER_AGENT = 'LibraryCommunity/0.1 (author catalog seed)';
const PAUSE_MS = 1000;

const works: SubjectWork[] = [];
for (const subject of SUBJECTS) {
  const url = `https://openlibrary.org/subjects/${subject}.json?limit=${WORKS_PER_SUBJECT}`;
  const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  if (!response.ok) {
    throw new Error(`Could not fetch the subject "${subject}": HTTP ${response.status}`);
  }

  const page = subjectPageSchema.parse(await response.json());
  works.push(...page.works);
  logger.info('[seed] fetched a subject from Open Library', { subject, works: page.works.length });
  await sleep(PAUSE_MS);
}

const authors = collectAuthors(works);
fs.writeFileSync(OUT_FILE, renderAuthors(authors));
logger.info('[seed] wrote the authors', {
  file: 'src/db/generated/open-library-authors.generated.json',
  authors: authors.length,
});

/** One author a line, so that a diff shows each author that changed. */
function renderAuthors(list: SeedAuthor[]): string {
  const lines = list.map((author) => `  ${JSON.stringify(author)}`);
  return `[\n${lines.join(',\n')}\n]\n`;
}
