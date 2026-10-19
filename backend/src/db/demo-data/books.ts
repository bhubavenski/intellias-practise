import type { CatalogBook } from '../../features/book/book.schemas.ts';

/** As Open Library's search answered for them, so that the posts link real works. */
export const DEMO_BOOKS: CatalogBook[] = [
  {
    openLibraryKey: 'OL17618370W',
    title: 'Clean Code',
    authorNames: ['Robert C. Martin'],
    firstPublishYear: 2008,
    coverId: 8065615,
  },
  {
    openLibraryKey: 'OL5748544W',
    title: 'The Pragmatic Programmer',
    authorNames: ['Andy Hunt', 'Dave Thomas'],
    firstPublishYear: 1999,
    coverId: 10143650,
  },
  {
    openLibraryKey: 'OL16551230W',
    title: 'Refactoring',
    authorNames: ['Martin Fowler'],
    firstPublishYear: 1999,
    coverId: 7087623,
  },
  {
    openLibraryKey: 'OL15992072W',
    title: 'Thinking, fast and slow',
    authorNames: ['Daniel Kahneman'],
    firstPublishYear: 2011,
    coverId: 13290711,
  },
  {
    openLibraryKey: 'OL17930368W',
    title: 'Atomic Habits',
    authorNames: ['James Clear'],
    firstPublishYear: 2016,
    coverId: 12539702,
  },
  {
    openLibraryKey: 'OL17075811W',
    title: 'Sapiens',
    authorNames: ['Yuval Noah Harari'],
    firstPublishYear: 2011,
    coverId: 8634250,
  },
  {
    openLibraryKey: 'OL1879162W',
    title: 'The Psychology of Everyday Things',
    authorNames: ['Donald A. Norman'],
    firstPublishYear: 1988,
    coverId: 10007224,
  },
  {
    openLibraryKey: 'OL3510570W',
    title: 'The Mythical Man-Month',
    authorNames: ['Frederick P. Brooks'],
    firstPublishYear: 1974,
    coverId: 6915361,
  },
  {
    openLibraryKey: 'OL17713267W',
    title: 'Deep Work',
    authorNames: ['Cal Newport'],
    firstPublishYear: 2016,
    coverId: 7988607,
  },
  {
    openLibraryKey: 'OL16086010W',
    title: 'The Lean Startup',
    authorNames: ['Eric Ries'],
    firstPublishYear: 2011,
    coverId: 7104760,
  },
  {
    openLibraryKey: 'OL17078706W',
    title: 'Zero to One',
    authorNames: ['Peter A. Thiel', 'Blake Masters'],
    firstPublishYear: 2001,
    coverId: 9002334,
  },
  {
    openLibraryKey: 'OL28521353W',
    title: 'Meditations',
    authorNames: ['Marcus Aurelius'],
    firstPublishYear: 2006,
    coverId: 13202688,
  },
];
