import {
  repeatedParam,
  rowIdParamSchema,
  rowIdSchema,
  searchQuerySchema,
} from '@library-community/service-lib';
import { z } from 'zod';
import { authorKeySchema, type Author } from '../author/index.ts';
import { imageIdSchema, type Image } from '../image/index.ts';
import { tagNameSchema, type Tag } from '../tag/index.ts';
import type { User, UserWithAvatar } from '../user/index.ts';

const LINK_MAX_LENGTH = 300;

/** An http(s) URL to a profile on `link`'s platform, turned into its canonical form. */
function profileLinkSchema(link: ProfileLink) {
  return z
    .url({ protocol: /^https?$/, hostname: link.hostname, error: link.message })
    .max(LINK_MAX_LENGTH)
    .transform((url, ctx) => {
      const name = new URL(url).pathname.match(link.path)?.[1];
      if (name === undefined) {
        ctx.issues.push({ code: 'custom', message: link.message, input: url });
        return z.NEVER;
      }
      return link.canonical(name);
    });
}

const linkedinLinkSchema = profileLinkSchema({
  // linkedin.com and its country subdomains, such as bg.linkedin.com.
  hostname: /^(?:[a-z0-9-]+\.)*linkedin\.com$/,
  // A name in another script arrives percent-encoded, as the URL parser leaves it.
  path: /^\/in\/([^/]+)\/?$/,
  canonical: (name) => `https://www.linkedin.com/in/${name}`,
  message: 'Enter the URL of a LinkedIn profile, such as https://www.linkedin.com/in/your-name',
});

const xLinkSchema = profileLinkSchema({
  hostname: /^(?:www\.)?(?:x|twitter)\.com$/,
  // X's handles: 1 to 15 letters, digits or underscores.
  path: /^\/([A-Za-z0-9_]{1,15})\/?$/,
  canonical: (handle) => `https://x.com/${handle}`,
  message: 'Enter the URL of an X profile, such as https://x.com/your_handle',
});

export const socialLinksSchema = z.object({
  linkedin: linkedinLinkSchema.nullable(),
  x: xLinkSchema.nullable(),
});

export const interestsSchema = z.object({
  interests: z.array(tagNameSchema).max(20, 'Choose up to 20 interests.'),
});

export const followedAuthorsSchema = z.object({
  authorIds: z.array(rowIdSchema).max(50, 'Choose up to 50 authors.'),
});

export const profileImageChoiceSchema = z.object({
  imageId: imageIdSchema.nullable(),
});

export const bioSchema = z.object({
  bio: z.string().trim().max(400, 'Write up to 400 characters.'),
});

export const USER_MATCHES = ['exact', 'partial'] as const;

/**
 * The query string of `GET /users`. Repeated ids and keys are merged, so that a user can still
 * have every one.
 */
export const userSearchQuerySchema = z
  .object({
    query: searchQuerySchema.shape.query.optional(),
    tagId: repeatedParam(rowIdParamSchema),
    authorKey: repeatedParam(authorKeySchema),
    match: z.enum(USER_MATCHES).default('exact'),
    offset: z.coerce.number().int().min(0).default(0),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .transform(({ query, tagId, authorKey, match, offset, limit }) => {
    const search: UserSearch = {
      query,
      tagIds: [...new Set(tagId)],
      authorKeys: [...new Set(authorKey)],
      match,
    };
    return { search, offset, limit };
  });

/** The query string of `GET /internal/users`: the users' ids, their names, or both. */
export const userLookupQuerySchema = z
  .object({
    userId: repeatedParam(rowIdParamSchema).pipe(z.array(z.number()).max(100)),
    name: repeatedParam(z.string().min(1)).pipe(z.array(z.string()).max(100)),
  })
  .transform(({ userId, name }) => ({ userIds: userId, names: name }));

export const followingQuerySchema = z.object({
  offset: z.coerce.number().int().min(0).default(0),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type SocialLinks = z.output<typeof socialLinksSchema>;

export type SocialPlatform = keyof SocialLinks;

export type FollowCounts = {
  followerCount: number;
  followingCount: number;
  followedByMe: boolean;
};

export type PostCounts = {
  /** The user's public posts, without their reposts. */
  postCount: number;
  /** The likes of those posts. */
  likeCount: number;
};

export type Profile = FollowCounts & PostCounts & {
  user: User;
  email: string | null;
  bio: string;
  avatar: Image | null;
  cover: Image | null;
  interests: Tag[];
  followedAuthors: Author[];
  socialLinks: SocialLinks;
};

export type ProfileImages = Pick<Profile, 'avatar' | 'cover'>;

export type ProfileImageSlot = keyof ProfileImages;

/** Whether a user has every interest and author searched for, or some of them. */
export type UserMatch = (typeof USER_MATCHES)[number];

export type UserSearch = {
  /** Normalized as searchQuerySchema leaves it. */
  query: string | undefined;
  tagIds: number[];
  authorKeys: string[];
  match: UserMatch;
};

export type UserSearchPage = z.output<typeof userSearchQuerySchema>;

export type FollowingPage = z.output<typeof followingQuerySchema>;

export type UserLookup = z.output<typeof userLookupQuerySchema>;

/** A user as the other services copy them: the name, the avatar and the interests' tag ids. */
export type UserWithInterests = UserWithAvatar & { interestTagIds: number[] };

export type FollowedUser = Pick<Profile, 'user' | 'avatar'>;

export type UserListItem = Pick<
  Profile,
  | 'user'
  | 'bio'
  | 'avatar'
  | 'interests'
  | 'followedAuthors'
  | 'followerCount'
  | 'postCount'
  | 'likeCount'
>;

export type UserList = { users: UserListItem[]; nextOffset: number | null };

export type FollowedUserList = { users: FollowedUser[]; nextOffset: number | null };

type ProfileLink = {
  hostname: RegExp;
  /** Matches the URL's path, and captures the name that the canonical URL is built from. */
  path: RegExp;
  canonical: (name: string) => string;
  message: string;
};
