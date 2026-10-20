import { z } from 'zod';
import { rowIdSchema } from '../../lib/row-id.ts';
import type { Author } from '../author/index.ts';
import { imageIdSchema, type Image } from '../image/index.ts';
import { tagNameSchema, type Tag } from '../tag/index.ts';
import type { User } from '../user/index.ts';

const LINK_MAX_LENGTH = 300;

type ProfileLink = {
  hostname: RegExp;
  /** Matches the URL's path, and captures the name that the canonical URL is built from. */
  path: RegExp;
  canonical: (name: string) => string;
  message: string;
};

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

export type SocialLinks = z.output<typeof socialLinksSchema>;

export type SocialPlatform = keyof SocialLinks;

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

export type FollowCounts = {
  followerCount: number;
  followingCount: number;
  followedByMe: boolean;
};

export type Profile = FollowCounts & {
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
