/**
 * Every scale goes from 1 to 5; `low` and `high` name its two ends, and `levels` say what each
 * score means, from 1 to 5. A level's `verdict` is what an average in it tells a reader about the
 * book.
 */
export const REVIEW_SCALES = [
  {
    key: 'overall',
    name: 'Overall',
    low: 'Not worth it',
    high: 'Must read',
    levels: [
      { name: 'Not worth it', description: 'Not worth the time.' },
      { name: 'Weak', description: 'A few good parts, but hard to recommend.' },
      { name: 'Decent', description: 'Worth reading if the topic interests you.' },
      { name: 'Good', description: 'A book to recommend.' },
      { name: 'Must read', description: 'One of the best on its topic.' },
    ],
  },
  {
    key: 'difficulty',
    name: 'Difficulty',
    low: 'Easy',
    high: 'Very hard',
    levels: [
      {
        name: 'Beginner',
        verdict: 'For beginners',
        description: 'No knowledge of the topic is needed.',
      },
      {
        name: 'Elementary',
        verdict: 'For readers who know the basics',
        description: 'Knowing the main terms of the topic is enough.',
      },
      {
        name: 'Intermediate',
        verdict: 'For readers with some experience',
        description: 'Expects some practice with the topic.',
      },
      {
        name: 'Advanced',
        verdict: 'For advanced readers',
        description: 'Expects solid experience and takes on the hard parts of the topic.',
      },
      {
        name: 'Professional',
        verdict: 'For professionals',
        description: 'Written for people who work in the field every day.',
      },
    ],
  },
  {
    key: 'depth',
    name: 'Depth',
    low: 'Overview',
    high: 'Exhaustive',
    levels: [
      {
        name: 'Overview',
        verdict: 'For a first look',
        description: 'Touches the main ideas without going into detail.',
      },
      {
        name: 'Introduction',
        verdict: 'For getting started',
        description: 'Explains the key ideas with a few details.',
      },
      {
        name: 'Solid coverage',
        verdict: 'For learning the topic',
        description: 'Covers the topic in enough detail to put it to use.',
      },
      {
        name: 'In-depth',
        verdict: 'For going deeper',
        description: 'Goes into the details and the less common cases.',
      },
      {
        name: 'Exhaustive',
        verdict: 'For specialists',
        description: 'Covers the topic in full and works as a reference.',
      },
    ],
  },
  {
    key: 'relevance',
    name: 'Relevance',
    low: 'Unfocused',
    high: 'On topic',
    levels: [
      {
        name: 'Unfocused',
        verdict: 'Expect long detours',
        description: 'Much of the book is about other things than its title promises.',
      },
      {
        name: 'Often off topic',
        verdict: 'Expect to skim',
        description: 'Stays near the topic but often wanders off it.',
      },
      {
        name: 'Mostly on topic',
        verdict: 'Some parts to skip',
        description: 'Sticks to the topic, with a few detours.',
      },
      {
        name: 'Focused',
        verdict: 'Little to skip',
        description: 'Leaves the topic only rarely.',
      },
      {
        name: 'On topic',
        verdict: 'Nothing to skip',
        description: 'Every part of the book serves its topic.',
      },
    ],
  },
  {
    key: 'applicability',
    name: 'Practical value',
    low: 'Theoretical',
    high: 'Directly usable',
    levels: [
      {
        name: 'Theoretical',
        verdict: 'For understanding the ideas',
        description: 'Explains ideas and background, with little to apply directly.',
      },
      {
        name: 'Mostly theory',
        verdict: 'Mostly theory',
        description: 'Has a few examples, but is mainly about ideas.',
      },
      {
        name: 'Balanced',
        verdict: 'Half theory, half practice',
        description: 'Explains the ideas and shows how to use them.',
      },
      {
        name: 'Mostly practical',
        verdict: 'Mostly hands-on',
        description: 'Mainly examples and techniques to try.',
      },
      {
        name: 'Directly usable',
        verdict: 'Ready to use at work',
        description: 'Gives steps and tools to apply right away.',
      },
    ],
  },
  {
    key: 'timeliness',
    name: 'Timeliness',
    low: 'Outdated',
    high: 'Up to date',
    levels: [
      {
        name: 'Outdated',
        verdict: 'Of historical interest',
        description: 'Most of it no longer matches how things are done today.',
      },
      {
        name: 'Partly outdated',
        verdict: 'Check against newer sources',
        description: 'Parts of it are out of date.',
      },
      {
        name: 'Holds up',
        verdict: 'Mostly still valid',
        description: 'The core still holds, though some details have moved on.',
      },
      {
        name: 'Mostly current',
        verdict: 'Largely current',
        description: 'Only small details are out of date.',
      },
      {
        name: 'Up to date',
        verdict: 'Reflects current practice',
        description: 'Matches how things are done today.',
      },
    ],
  },
] as const;

export const SCORES = [1, 2, 3, 4, 5] as const;

/** Below this many reviews, one more review can still move an average to another level. */
export const ENOUGH_REVIEWS = 5;

export type ReviewScale = (typeof REVIEW_SCALES)[number];

export type ReviewScaleKey = ReviewScale['key'];

export type DetailScale = Exclude<ReviewScale, { key: 'overall' }>;

export type ScaleLevel = { name: string; description: string };

export type DetailLevel = ScaleLevel & { verdict: string };

export type Score = (typeof SCORES)[number];

/** The scales other than the overall score, which is shown apart as stars. */
export const DETAIL_SCALES = REVIEW_SCALES.filter(
  (scale): scale is DetailScale => scale.key !== 'overall'
);

/** The bar from 1 to 5 is split into five equal parts, one per level. */
export function levelForAverage(levels: readonly DetailLevel[], average: number): DetailLevel {
  const share = (average - 1) / 4;
  const index = Math.min(Math.floor(share * levels.length), levels.length - 1);
  return levels[index];
}
