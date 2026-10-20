import type { DemoScores } from './reviews.ts';

/** The scales besides the overall score, which a made-up review scores or leaves out. */
const OPTIONAL_SCALES = ['difficulty', 'depth', 'relevance', 'applicability'] as const;

/**
 * The same number from 0 to 1 for the same words on every run, so that the demo seeds make up the
 * same reviews each time (FNV-1a, a short string hash).
 */
export function stableFraction(...words: string[]): number {
  let hash = 2166136261;
  for (const char of words.join('/')) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 2 ** 32;
}

/**
 * The scores that a reader gives a book without a text. Each book has a quality of its own, from
 * 2.5 to 4.8, that the readers' overall scores spread around by a point; newer books score higher
 * on timeliness. Each optional scale is scored by about half of the readers.
 */
export function makeDemoScores(
  reader: string,
  book: { openLibraryKey: string; firstPublishYear: number | null }
): DemoScores {
  const key = book.openLibraryKey;
  const quality = 2.5 + stableFraction(key) * 2.3;
  const scores: DemoScores = {
    overall: toScore(quality + stableFraction(reader, key) * 2 - 1),
  };

  for (const scale of OPTIONAL_SCALES) {
    if (stableFraction(reader, key, scale) < 0.5) continue;
    const bookLevel = 1 + stableFraction(key, scale) * 4;
    scores[scale] = toScore(bookLevel + stableFraction(reader, key, scale, 'spread') - 0.5);
  }
  if (book.firstPublishYear !== null && stableFraction(reader, key, 'timeliness') >= 0.5) {
    scores.timeliness = timelinessOf(book.firstPublishYear);
  }
  return scores;
}

function timelinessOf(firstPublishYear: number): number {
  if (firstPublishYear >= 2018) return 5;
  if (firstPublishYear >= 2010) return 4;
  if (firstPublishYear >= 2000) return 3;
  if (firstPublishYear >= 1990) return 2;
  return 1;
}

function toScore(value: number): number {
  return Math.min(5, Math.max(1, Math.round(value)));
}
