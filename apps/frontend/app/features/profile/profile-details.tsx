import { EnvelopeIcon } from '@heroicons/react/24/outline';
import { SocialLinkButtons } from './social-link-buttons';
import type { SocialLink } from './social-links';

/** Where to reach the user: their email in a gray pill, and their profiles on other platforms. */
export function ProfileDetails({ email, socialLinks }: ProfileDetailsProps) {
  const emailHref = `mailto:${email ?? ''}`;
  const hasSocialLinks = socialLinks.length > 0;

  return (
    <ul className="flex flex-wrap items-center gap-2">
      {email !== null && (
        <li className="min-w-0">
          <a
            href={emailHref}
            className="flex h-10 min-w-0 items-center gap-2 rounded-full bg-profile-chip px-3.5 text-sm text-profile-link transition hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
          >
            <EnvelopeIcon aria-hidden className="size-4.5 shrink-0 text-profile-link/75" />
            <span className="truncate">{email}</span>
          </a>
        </li>
      )}
      {hasSocialLinks && (
        <li>
          <SocialLinkButtons links={socialLinks} />
        </li>
      )}
    </ul>
  );
}

type ProfileDetailsProps = {
  /** `null` when the user keeps it private. */
  email: string | null;
  socialLinks: SocialLink[];
};
