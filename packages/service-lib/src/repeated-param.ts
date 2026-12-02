import { z } from 'zod';

/** 
 * TODO: always include examples of how to use the function
 * A query parameter that may be repeated arrives as one string, or as an array of them. */
export function repeatedParam<T extends z.ZodType>(item: T) {
  return z.preprocess((value) => (value === undefined ? [] : [value].flat()), z.array(item));
}
