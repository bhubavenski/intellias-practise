import type { Expression, Kysely, SqlBool } from 'kysely';
import type { DB } from '../../db/generated/schema.generated.ts';
import { createRepoHelpers } from '../../lib/repo/index.ts';
import { imageFromJoin } from '../image/index.ts';
import type { UserLookup, UserWithInterests } from './profile.schemas.ts';

export function createUserWithInterestsRepo(db: Kysely<DB>) {
  const { run } = createRepoHelpers('user');

  return {
    /**
     * The users whose id or name is in the lookup, by name, each with the tag ids of their
     * interests in the user's order.
     *
     * @example
     * await userWithInterestsRepo.findBy({ userIds: [7], names: ['maria'] });
     * // ok([
     * //   { id: 7, name: 'ivan', avatar: { id: '0b7e…', width: 400, height: 400 },
     * //     interestTagIds: [] },
     * //   { id: 8, name: 'maria', avatar: null, interestTagIds: [3, 1] },
     * // ])
     * await userWithInterestsRepo.findBy({ userIds: [], names: [] }); // ok([])
     */
    findBy(lookup: UserLookup) {
      return run(
        async (): Promise<UserWithInterests[]> => {
          const rows = await db
            .selectFrom('user')
            .leftJoin('image as avatar', 'avatar.id', 'user.avatarImageId')
            .select([
              'user.id',
              'user.name',
              'avatar.id as avatarId',
              'avatar.width as avatarWidth',
              'avatar.height as avatarHeight',
            ])
            .where((eb) => {
              const matches: Expression<SqlBool>[] = [];
              if (lookup.userIds.length > 0) matches.push(eb('user.id', 'in', lookup.userIds));
              if (lookup.names.length > 0) matches.push(eb('user.name', 'in', lookup.names));
              return eb.or(matches);
            })
            .orderBy('user.name')
            .execute();

          const interests = Map.groupBy(
            await findInterests(rows.map((row) => row.id)),
            (interest) => interest.userId
          );
          return rows.map((row) => ({
            id: row.id,
            name: row.name,
            avatar: imageFromJoin(row.avatarId, row.avatarWidth, row.avatarHeight),
            interestTagIds: (interests.get(row.id) ?? []).map((interest) => interest.tagId),
          }));
        },
        { errorHandlers: {} }
      );
    },
  };

  async function findInterests(userIds: number[]) {
    if (userIds.length === 0) return [];

    return db
      .selectFrom('user_tag_xref')
      .select(['userId', 'tagId'])
      .where('userId', 'in', userIds)
      .orderBy('position')
      .execute();
  }
}
