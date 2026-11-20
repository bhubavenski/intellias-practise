import type { ReactNode } from 'react';
import type { Image } from '~/api/generated';
import { Avatar } from '~/components/avatar';
import { imageUrl } from '~/features/image/image.data';
import { AVATAR_SIZE } from './profile-layout';

type ProfilePictureProps = {
  /** `undefined` while the profile loads. */
  avatar: Image | null | undefined;
  /** Sits over the picture, and can show on its hover with `group-hover:`. */
  children?: ReactNode;
};

const RING = `group relative block rounded-full bg-white p-1 ${AVATAR_SIZE}`;

/** The large avatar of a profile, in a white ring. */
export function ProfilePicture({ avatar, children }: ProfilePictureProps) {
  const avatarUrl = avatar ? imageUrl(avatar.id) : undefined;

  return (
    <span className={RING}>
      <Avatar url={avatarUrl} className="size-full" />
      {children}
    </span>
  );
}
