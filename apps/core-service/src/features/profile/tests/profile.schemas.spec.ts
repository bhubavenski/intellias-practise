import { describe, expect, test } from 'vitest';
import {
  followedAuthorsSchema,
  interestsSchema,
  socialLinksSchema,
  type SocialLinks,
} from '../profile.schemas.ts';

function linksWith(platform: Platform, url: string | null): Record<Platform, string | null> {
  const links: Record<Platform, string | null> = { linkedin: null, x: null };
  links[platform] = url;
  return links;
}

describe('socialLinksSchema', () => {
  describe.each<{ platform: Platform; accepted: AcceptedLink[]; rejected: RejectedLink[] }>([
    {
      platform: 'linkedin',
      accepted: [
        {
          url: 'https://www.linkedin.com/in/ivan-petrov',
          stored: 'https://www.linkedin.com/in/ivan-petrov',
        },
        {
          url: 'http://linkedin.com/in/ivan-petrov/',
          stored: 'https://www.linkedin.com/in/ivan-petrov',
        },
        {
          url: 'https://bg.linkedin.com/in/ivan-petrov?trk=public_profile#about',
          stored: 'https://www.linkedin.com/in/ivan-petrov',
        },
        {
          url: 'https://WWW.LinkedIn.com/in/ivan-petrov',
          stored: 'https://www.linkedin.com/in/ivan-petrov',
        },
        {
          url: 'https://www.linkedin.com/in/иван',
          stored: 'https://www.linkedin.com/in/%D0%B8%D0%B2%D0%B0%D0%BD',
        },
      ],
      rejected: [
        { url: 'linkedin.com/in/ivan-petrov', why: 'without a protocol' },
        { url: 'ftp://linkedin.com/in/ivan-petrov', why: 'over ftp' },
        { url: 'https://linkedin.com.example.com/in/ivan', why: 'on another host' },
        { url: 'https://www.linkedin.com/company/acme', why: 'to a company' },
        { url: 'https://www.linkedin.com/in/', why: 'without a name' },
        { url: 'https://www.linkedin.com/in/ivan/details', why: 'below a profile' },
        { url: 'https://x.com/ivan_petrov', why: 'to X' },
        { url: `https://www.linkedin.com/in/${'a'.repeat(300)}`, why: 'over 300 characters' },
      ],
    },
    {
      platform: 'x',
      accepted: [
        { url: 'https://x.com/ivan_petrov', stored: 'https://x.com/ivan_petrov' },
        { url: 'https://twitter.com/ivan_petrov', stored: 'https://x.com/ivan_petrov' },
        { url: 'http://www.x.com/Ivan_Petrov/?s=20', stored: 'https://x.com/Ivan_Petrov' },
      ],
      rejected: [
        { url: 'https://x.com/ivan_petrov_reader', why: 'with a handle over 15 characters' },
        { url: 'https://x.com/ivan-petrov', why: 'with a hyphen in the handle' },
        { url: 'https://x.com/ivan_petrov/status/1', why: 'to a post' },
        { url: 'https://mobile.x.com/ivan_petrov', why: 'on a subdomain other than www' },
        { url: 'https://x.com/', why: 'without a handle' },
      ],
    },
  ])('$platform', ({ platform, accepted, rejected }) => {
    test.each(accepted)('stores $url as $stored', ({ url, stored }) => {
      const parsed = socialLinksSchema.parse(linksWith(platform, url));

      expect(parsed[platform]).toBe(stored);
    });

    test.each(rejected)('rejects a URL $why, under its field', ({ url }) => {
      const parsed = socialLinksSchema.safeParse(linksWith(platform, url));

      expect(parsed.success).toBe(false);
      expect(parsed.error?.issues.map((issue) => issue.path)).toEqual([[platform]]);
    });
  });

  test('takes null for a link the user has none of', () => {
    expect(socialLinksSchema.parse({ linkedin: null, x: null })).toEqual({ linkedin: null, x: null });
  });

  test('rejects a body that leaves a link out', () => {
    expect(socialLinksSchema.safeParse({ linkedin: null }).success).toBe(false);
  });
});

describe('interestsSchema', () => {
  test('rejects 21 interests, with the limit of 20', () => {
    const names = Array.from({ length: 21 }, (_, n) => `Topic ${n}`);

    const parsed = interestsSchema.safeParse({ interests: names });

    expect(parsed.error?.issues).toMatchObject([
      { path: ['interests'], message: 'Choose up to 20 interests.' },
    ]);
  });
});

describe('followedAuthorsSchema', () => {
  test('rejects 51 authors, with the limit of 50', () => {
    const authorIds = Array.from({ length: 51 }, (_, n) => n + 1);

    const parsed = followedAuthorsSchema.safeParse({ authorIds });

    expect(parsed.error?.issues).toMatchObject([
      { path: ['authorIds'], message: 'Choose up to 50 authors.' },
    ]);
  });
});

type Platform = keyof SocialLinks;
type AcceptedLink = { url: string; stored: string };
type RejectedLink = { url: string; why: string };
