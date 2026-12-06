const LATIN = 'abcdefghijklmnopqrstuvwxyz';

let namesGiven = 0;

/**
 * A name nobody has registered, of letters only, as sign-up requires. The prefix makes the readers
 * that the tests registered easy to find and delete.
 */
export function uniqueName(): string {
  namesGiven += 1;
  const suffix = [Date.now(), __VU, namesGiven, Math.floor(Math.random() * 1_000_000)]
    .map((value) => toLetters(value))
    .join('');
  return `Loadtest${suffix}`;
}

/** A version 4 UUID, which the API accepts as an `Idempotency-Key`. */
export function randomUuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (placeholder) => {
    const digit = Math.floor(Math.random() * 16);
    return (placeholder === 'x' ? digit : (digit & 0x3) | 0x8).toString(16);
  });
}

export function pickRandom<Item>(items: Item[]): Item | undefined {
  return items[Math.floor(Math.random() * items.length)];
}

/** Whether a random draw falls under `share`, a number from 0 to 1. */
export function happens(share: number): boolean {
  return Math.random() < share;
}

/** A number written with the letters `a` to `z` as its digits, since a name has no digits. */
function toLetters(value: number): string {
  return value
    .toString(LATIN.length)
    .split('')
    .map((digit) => LATIN[parseInt(digit, LATIN.length)])
    .join('');
}
