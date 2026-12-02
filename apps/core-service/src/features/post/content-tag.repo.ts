import type { Kysely } from 'kysely';
import type { DB } from '../../db/generated/schema.generated.ts';
import { createRepoHelpers } from '../../lib/repo/index.ts';
import type { Tag } from '../tag/index.ts';

export function createContentTagRepo(db: Kysely<DB>) {
  const { run } = createRepoHelpers('content_tag_xref');

  return {
    /** Each content's tags, in their order. A content without tags has no entry. */
    async findByContents(contentIds: number[]) {
      const rows = await run(
        async () => {
          if (contentIds.length === 0) return [];
          return db
            .selectFrom('content_tag_xref')
            .innerJoin('tag', 'tag.id', 'content_tag_xref.tagId')
            .select(['content_tag_xref.contentId', 'tag.id', 'tag.name'])
            .where('content_tag_xref.contentId', 'in', contentIds)
            .orderBy('content_tag_xref.position')
            .execute();
        },
        { errorHandlers: {} }
      );

      return rows.map((found) => {
        const tagsByContent = new Map<number, Tag[]>();
        for (const { contentId, id, name } of found) {
          const tags = tagsByContent.get(contentId) ?? [];
          tags.push({ id, name });
          tagsByContent.set(contentId, tags);
        }
        return tagsByContent;
      });
    },

    /** Run it inside the transaction that writes the content. */
    replaceForContent(contentId: number, tagIds: number[]) {
      const rows = tagIds.map((tagId, position) => ({ contentId, tagId, position }));

      return run(
        async () => {
          await db.deleteFrom('content_tag_xref').where('contentId', '=', contentId).execute();
          if (rows.length > 0) await db.insertInto('content_tag_xref').values(rows).execute();
        },
        { errorHandlers: {} }
      );
    },
  };
}
