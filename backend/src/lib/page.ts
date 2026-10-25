/**
 * TODO: this seems like explanation of Cursor mechanisum. It is good to say that
 * A page of rows that were read with one row more than `limit`, to tell whether there's a next
 * page: then `next` is the id of the page's last row, which the next page starts after.
 */
export function toPage<T extends { id: number }>(
  found: T[],
  limit: number
): { items: T[]; next: number | null } {
  const items = found.slice(0, limit);
  const lastItem = items.at(-1);
  const hasNextPage = found.length > limit && lastItem !== undefined;
  return { items, next: hasNextPage ? lastItem.id : null };
}
