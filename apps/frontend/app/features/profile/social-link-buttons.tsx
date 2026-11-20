import type { IconType } from 'react-icons';
import { FaLinkedinIn, FaXTwitter } from 'react-icons/fa6';
import type { SocialLinks } from '~/api/generated';
import { CircleLink } from '~/components/ui/circle-button';
import type { SocialLink } from './social-links';

/**
 * The logos fill different parts of their boxes: each has the size that matches the other, and
 * LinkedIn's, which sits at the top of its box, moves down to the middle.
 */
const LOGOS: Record<keyof SocialLinks, { Icon: IconType; className: string }> = {
  linkedin: {
    Icon: FaLinkedinIn,
    className: 'size-4 translate-y-px',
  },
  x: { Icon: FaXTwitter, className: 'size-4.5' },
};

/** The user's profiles on other platforms, as round buttons that open them in a new tab. */
export function SocialLinkButtons({ links }: { links: SocialLink[] }) {
  const buttons = links.map((link) => ({ ...link, ...LOGOS[link.platform] }));

  return (
    <ul className="flex gap-2">
      {buttons.map(({ platform, label, url, Icon, className }) => (
        <li key={platform}>
          <CircleLink label={label} href={url}>
            <Icon className={className} aria-hidden />
          </CircleLink>
        </li>
      ))}
    </ul>
  );
}
