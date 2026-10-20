import {
  ArrowPathIcon,
  ArrowUpTrayIcon,
  EllipsisHorizontalIcon,
  MagnifyingGlassIcon,
  PhotoIcon,
  TrashIcon,
} from '@heroicons/react/24/outline';
import { ImagePicker } from '~/components/image-picker';
import { CircleButton } from '~/components/ui/circle-button';

type ProfileBannerActionsProps = {
  hasCover: boolean;
  isSavingCover: boolean;
  onCoverPick: (file: File) => void;
  onCoverRemove: () => void;
};

export function ProfileBannerActions({
  hasCover,
  isSavingCover,
  onCoverPick,
  onCoverRemove,
}: ProfileBannerActionsProps) {
  return (
    <div className="flex gap-2 sm:gap-3">
      <ImagePicker label="Cover image" onPick={onCoverPick}>
        {(openPicker) => (
          <CircleButton
            label="Change cover"
            variant="glass"
            onClick={openPicker}
            disabled={isSavingCover}
          >
            {isSavingCover ? (
              <ArrowPathIcon className="size-5 animate-spin stroke-2" />
            ) : (
              <PhotoIcon className="size-5 stroke-2" />
            )}
          </CircleButton>
        )}
      </ImagePicker>
      {hasCover && (
        <CircleButton
          label="Remove cover"
          variant="glass"
          onClick={onCoverRemove}
          disabled={isSavingCover}
        >
          <TrashIcon className="size-5 stroke-2" />
        </CircleButton>
      )}
      <CircleButton label="Search" variant="glass">
        <MagnifyingGlassIcon className="size-5 stroke-2" />
      </CircleButton>
      <CircleButton label="Share" variant="glass">
        <ArrowUpTrayIcon className="size-5 stroke-2" />
      </CircleButton>
      <CircleButton label="More" variant="glass">
        <EllipsisHorizontalIcon className="size-6 stroke-2" />
      </CircleButton>
    </div>
  );
}
