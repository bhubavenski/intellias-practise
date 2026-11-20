import {
  AVATAR_PLACE,
  AVATAR_SIZE,
  BANNER_SHAPE,
  COLUMN,
  COLUMNS,
  PANEL,
  TABS_COLUMN,
} from './profile-layout';

const BANNER = `bg-white/70 ${BANNER_SHAPE}`;
const AVATAR = `shrink-0 rounded-full border-4 border-white bg-neutral-200 ${AVATAR_SIZE} ${AVATAR_PLACE}`;

type ProfileSkeletonProps = { label: string };

/** Gray shapes where the profile will be, while it loads. */
export function ProfileSkeleton({ label }: ProfileSkeletonProps) {
  return (
    <div className="animate-pulse">
      <div className={BANNER} />
      <div className={PANEL}>
        <div className={COLUMNS}>
          <div className={COLUMN}>
            <div className="flex flex-col gap-4 @xl:flex-row @xl:gap-3">
              <div className={AVATAR} />
              <div className="flex flex-col gap-3 @xl:pt-3">
                <div className="h-8 w-56 max-w-full rounded-full bg-neutral-200 @xl:h-9 @xl:w-64" />
                <div className="h-5 w-40 rounded-full bg-neutral-100" />
              </div>
            </div>
            <div className="mt-8 h-24 max-w-[56rem] rounded-3xl bg-neutral-100" />
          </div>
          <div className={TABS_COLUMN}>
            <div className="h-12 rounded-full bg-neutral-100" />
            <div className="mt-6 h-52 rounded-[28px] bg-profile-featured" />
          </div>
        </div>
      </div>
      <p className="sr-only">{label}</p>
    </div>
  );
}
