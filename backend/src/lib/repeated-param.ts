import { z } from 'zod';

/** A query parameter that may be repeated arrives as one string, or as an array of them. */
export function repeatedParam<T extends z.ZodType>(item: T) {
  return z.preprocess((value) => (value === undefined ? [] : [value].flat()), z.array(item));
}
