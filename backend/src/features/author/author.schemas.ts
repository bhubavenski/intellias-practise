import { z } from 'zod';

export type Author = {
  id: number;
  name: string;
  openLibraryKey: string;
  topWork: string | null;
};

/** An Open Library author's key, such as OL2653686A. */
export const authorKeySchema = z.string().regex(/^OL\d+A$/, 'Choose an author from the search.');
