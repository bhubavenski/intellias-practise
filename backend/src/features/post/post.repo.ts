import { sql } from 'kysely';
import { err, ok, safeTry, type Result } from 'neverthrow';
import { BaseRepo, transaction } from '../../lib/repo/index.ts';
import { contentTagRepo } from './content-tag.repo.ts';
import { contentRepo } from './content.repo.ts';
import { toBook, type Book, type BookArea } from '../book/index.ts';
import { imageFromJoin } from '../image/index.ts';
import type { Tag } from '../tag/index.ts';
import type { Post, Visibility } from './post.schemas.ts';

export type PostFields = {
  visibility: Visibility;
  title: string | null;
  summary: string | null;
  body: string;
  coverImageId: string | null;
  bookId: number | null;
  tagIds: number[];
};

/** Who may read and change a post, and the cover that an edit or a delete lets go of. */
export type PostAccess = {
  authorId: number;
  visibility: Visibility;
  coverImageId: string | null;
  isRepost: boolean;
  repostOfId: number | null;
};

/** The posts that `viewerId` may read: public ones, and their own private ones. */
export type PostFilter = {
  viewerId: number;
  ids?: number[] | undefined;
  authorId?: number | undefined;
  /** Only the posts older than this one. */
  before?: number | undefined;
  limit?: number | undefined;
};

type NewPostRow = {
  contentId: number;
  title: string | null;
  summary: string | null;
  body: string;
  coverImageId: string | null;
  repostOfId: number | null;
};

class PostRepo extends BaseRepo<'post'> {
  constructor() {
    super('post');
  }

  /**
   * The content's row, the post's row and the tags, in one transaction. Answers the new id.
   * `repostOfId` makes it a repost of that post.
   */
  create(
    authorId: number,
    { visibility, title, summary, body, coverImageId, bookId, tagIds }: PostFields,
    repostOfId: number | null = null
  ) {
    return transaction(async (trx) => {
      const contents = contentRepo.withDb(trx);
      const posts = this.withDb(trx);
      const contentTags = contentTagRepo.withDb(trx);

      return safeTry(async function* () {
        const id = yield* await contents.create({ authorId, kind: 'post', visibility, bookId });
        yield* await posts.insertPost({
          contentId: id,
          title,
          summary,
          body,
          coverImageId,
          repostOfId,
        });
        yield* await contentTags.replaceForContent(id, tagIds);
        return ok(id);
      });
    });
  }

  /** Replaces all of the post's fields in one transaction, and sets `updatedAt`. */
  update(
    id: number,
    { visibility, title, summary, body, coverImageId, bookId, tagIds }: PostFields
  ) {
    return transaction(async (trx) => {
      const contents = contentRepo.withDb(trx);
      const posts = this.withDb(trx);
      const contentTags = contentTagRepo.withDb(trx);

      return safeTry(async function* () {
        yield* await contents.change(id, { visibility, bookId });
        yield* await posts.changePost(id, { title, summary, body, coverImageId });
        yield* await contentTags.replaceForContent(id, tagIds);
        return ok(undefined);
      });
    });
  }

  /** The content's row goes, and the post's row and its tags with it. */
  delete(id: number) {
    return contentRepo.delete(id);
  }

  findAccess(id: number) {
    return this.read<PostAccess | undefined>(async () => {
      const found = await this.db
        .selectFrom('content')
        .innerJoin('post', 'post.contentId', 'content.id')
        .select([
          'content.authorId',
          'content.visibility',
          'post.coverImageId',
          'post.isRepost',
          'post.repostOfId',
        ])
        .where('content.id', '=', id)
        .executeTakeFirst();
      return found && { ...found, visibility: found.visibility as Visibility };
    });
  }

  /** The newest first. */
  async findPosts({
    viewerId,
    ids,
    authorId,
    before,
    limit,
  }: PostFilter): Promise<Result<Post[], never>> {
    if (ids?.length === 0) return ok([]);

    const rows = await this.read(() => {
      let query = this.db
        .selectFrom('content')
        .innerJoin('post', 'post.contentId', 'content.id')
        .innerJoin('user', 'user.id', 'content.authorId')
        .leftJoin('image', 'image.id', 'post.coverImageId')
        .leftJoin('image as avatar', 'avatar.id', 'user.avatarImageId')
        .leftJoin('book', 'book.id', 'content.bookId')
        .select([
          'content.id',
          'content.authorId',
          'user.name as authorName',
          'avatar.id as avatarId',
          'avatar.width as avatarWidth',
          'avatar.height as avatarHeight',
          'content.visibility',
          'post.title',
          'post.summary',
          'post.body',
          'post.isRepost',
          'post.repostOfId',
          'image.id as coverId',
          'image.width as coverWidth',
          'image.height as coverHeight',
          'book.openLibraryKey as bookKey',
          'book.title as bookTitle',
          'book.authorNames as bookAuthorNames',
          'book.firstPublishYear as bookFirstPublishYear',
          'book.coverId as bookCoverId',
          'book.area as bookArea',
          sql<number>`(select count(*)::int from content_like_xref l where l."contentId" = content.id)`.as(
            'likeCount'
          ),
          sql<number>`(select count(*)::int from comment c where c."contentId" = content.id)`.as(
            'commentCount'
          ),
          sql<boolean>`exists(select 1 from content_like_xref l where l."contentId" = content.id and l."userId" = ${viewerId})`.as(
            'likedByMe'
          ),
          sql<number>`(select count(*)::int from post r where r."repostOfId" = content.id)`.as(
            'repostCount'
          ),
          'content.createdAt',
          'content.updatedAt',
        ])
        .where((eb) =>
          eb.or([eb('content.visibility', '=', 'public'), eb('content.authorId', '=', viewerId)])
        )
        .orderBy('content.id', 'desc');

      if (ids !== undefined) query = query.where('content.id', 'in', ids);
      if (authorId !== undefined) query = query.where('content.authorId', '=', authorId);
      if (before !== undefined) query = query.where('content.id', '<', before);
      if (limit !== undefined) query = query.limit(limit);

      return query.execute();
    });
    if (rows.isErr()) return err(rows.error);

    const found = rows.value;
    const tags = await contentTagRepo.findByContents(found.map((row) => row.id));
    // The originals are never reposts, so this reads one level. The viewer's filter applies to
    // them too: an original made private since is left out.
    const originals = await this.findPosts({ viewerId, ids: originalIdsOf(found) });
    if (originals.isErr()) return err(originals.error);
    const originalsById = new Map(originals.value.map((original) => [original.id, original]));

    return tags.map((tagsByContent) =>
      found.map((row) => {
        const repostOf =
          row.repostOfId === null ? null : (originalsById.get(row.repostOfId) ?? null);
        return toPost(row, tagsByContent.get(row.id) ?? [], repostOf);
      })
    );
  }

  private insertPost(row: NewPostRow) {
    return this.write(async () => {
      await this.db
        .insertInto('post')
        .values({ ...row, isRepost: row.repostOfId !== null })
        .execute();
    });
  }

  private changePost(contentId: number, fields: Omit<NewPostRow, 'contentId' | 'repostOfId'>) {
    return this.write(async () => {
      await this.db.updateTable('post').set(fields).where('contentId', '=', contentId).execute();
    });
  }
}

export const postRepo = new PostRepo();

type PostRow = {
  id: number;
  authorId: number;
  authorName: string;
  avatarId: string | null;
  avatarWidth: number | null;
  avatarHeight: number | null;
  visibility: string;
  title: string | null;
  summary: string | null;
  body: string;
  coverId: string | null;
  coverWidth: number | null;
  coverHeight: number | null;
  bookKey: string | null;
  bookTitle: string | null;
  bookAuthorNames: string[] | null;
  bookFirstPublishYear: number | null;
  bookCoverId: number | null;
  bookArea: string | null;
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
  isRepost: boolean;
  repostOfId: number | null;
  repostCount: number;
  createdAt: Date;
  updatedAt: Date;
};

function toPost(row: PostRow, tags: Tag[], repostOf: Post | null): Post {
  return {
    id: row.id,
    author: {
      id: row.authorId,
      name: row.authorName,
      avatar: imageFromJoin(row.avatarId, row.avatarWidth, row.avatarHeight),
    },
    // The table's CHECK allows only the visibilities.
    visibility: row.visibility as Visibility,
    title: row.title,
    summary: row.summary,
    body: row.body,
    coverImage: imageFromJoin(row.coverId, row.coverWidth, row.coverHeight),
    book: bookOf(row),
    tags,
    likeCount: row.likeCount,
    commentCount: row.commentCount,
    likedByMe: row.likedByMe,
    isRepost: row.isRepost,
    repostOf,
    repostCount: row.repostCount,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/** The left join leaves the book's columns null when the post is about no book. */
function bookOf(row: PostRow): Book | null {
  if (row.bookKey === null || row.bookTitle === null || row.bookArea === null) return null;
  return toBook({
    openLibraryKey: row.bookKey,
    title: row.bookTitle,
    authorNames: row.bookAuthorNames ?? [],
    firstPublishYear: row.bookFirstPublishYear,
    coverId: row.bookCoverId,
    // The table's CHECK allows only the areas.
    area: row.bookArea as BookArea,
  });
}

function originalIdsOf(rows: { repostOfId: number | null }[]): number[] {
  return rows.flatMap((row) => (row.repostOfId === null ? [] : [row.repostOfId]));
}
