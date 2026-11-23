export const BOOK_AREAS = [
  'languages',
  'frontend',
  'backend',
  'mobile',
  'databases',
  'security',
  'devops',
  'architecture',
  'testing',
  'algorithms',
  'ai',
] as const;

export type BookArea = (typeof BOOK_AREAS)[number];
