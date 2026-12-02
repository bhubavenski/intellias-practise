import type { Tag } from './tag.schemas.ts';

export function withoutRepeats(tags: Tag[]): Tag[] {
  const seen = new Set<number>();
  const unique: Tag[] = [];
  for (const tag of tags) {
    if (seen.has(tag.id)) continue;
    seen.add(tag.id);
    unique.push(tag);
  }
  return unique;
}
