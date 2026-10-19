import { BriefcaseIcon, LinkIcon, MapPinIcon } from '@heroicons/react/24/outline';
import type { ReactNode } from 'react';
import { DetailChip } from './detail-chip';

type ProfileDetailsProps = {
  location: string;
  availability: string;
  website: string;
  /** Comes after the details, a little apart, and wraps with them. */
  children?: ReactNode;
};

/** Where the user lives, whether they're open to work, and their website. */
export function ProfileDetails({ location, availability, website, children }: ProfileDetailsProps) {
  return (
    <ul className="flex flex-wrap items-center gap-2">
      <li>
        <DetailChip icon={<MapPinIcon />}>{location}</DetailChip>
      </li>
      <li>
        <DetailChip icon={<BriefcaseIcon />}>
          {availability}
          <span
            aria-hidden="true"
            className="ml-0.5 size-2.5 rounded-full bg-profile-online"
          />
        </DetailChip>
      </li>
      <li>
        <DetailChip icon={<LinkIcon />} tone="link">
          {website}
        </DetailChip>
      </li>
      {children && <li>{children}</li>}
    </ul>
  );
}
