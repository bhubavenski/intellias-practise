import type { ReactNode } from 'react';
import type { Image } from '~/api/generated';
import { imageUrl } from '~/features/image/image.data';
import { ProfileBannerArt } from './profile-banner-art';
import { BANNER_SHAPE } from './profile-layout';

type ProfileCoverProps = {
  /** `undefined` while the profile loads. */
  cover: Image | null | undefined;
  /** Sits over the cover. */
  children?: ReactNode;
};

const BANNER = `relative overflow-hidden ${BANNER_SHAPE}`;

/** The user's cover picture, or the default art without one. */
export function ProfileCover({ cover, children }: ProfileCoverProps) {
  const coverUrl = cover ? imageUrl(cover.id) : undefined;

  return (
    <div className={BANNER}>
      {coverUrl ? (
        <img src={coverUrl} alt="" className="absolute inset-0 size-full object-cover" />
      ) : (
        <ProfileBannerArt />
      )}
      {children}
    </div>
  );
}
