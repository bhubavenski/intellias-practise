import type { IconType } from 'react-icons';
import { FaLinkedinIn, FaXTwitter } from 'react-icons/fa6';
import type { SocialLinks } from '~/api/generated';
import type { SocialLink } from './social-links';

const ICONS: Record<keyof SocialLinks, IconType> = {
  linkedin: FaLinkedinIn,
  x: FaXTwitter,
};

/** The user's profiles on other platforms, as chips that open them in a new tab. */
export function SocialLinkChips({ links }: { links: SocialLink[] }) {
  const chips = links.map((link) => ({ ...link, Icon: ICONS[link.platform] }));

  return (
    <ul className="flex flex-col items-start gap-[7px]">
      {chips.map(({ platform, label, url, Icon }) => (
        <li key={platform}>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-[25px] items-center gap-1.5 rounded-[5px] bg-gray-100 px-1.5 text-[13.5px] text-gray-800 transition hover:bg-gray-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            <Icon className="size-3.5" aria-hidden />
            {label}
          </a>
        </li>
      ))}
    </ul>
  );
}
