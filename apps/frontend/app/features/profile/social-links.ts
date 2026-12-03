import type { SocialLinks } from '~/api/generated';

const PLATFORMS: { platform: keyof SocialLinks; label: string }[] = [
  { platform: 'x', label: 'X' },
  { platform: 'linkedin', label: 'LinkedIn' },
];

/** The links that the user has, each with its platform's name, in the same order everywhere. */
export function socialLinksToShow(links: SocialLinks): SocialLink[] {
  return PLATFORMS.flatMap(({ platform, label }) => {
    const url = links[platform];
    return url === null ? [] : [{ platform, label, url }];
  });
}

export type SocialLink = { platform: keyof SocialLinks; label: string; url: string };
