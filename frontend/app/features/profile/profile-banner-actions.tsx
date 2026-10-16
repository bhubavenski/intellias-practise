import {
  ArrowUpTrayIcon,
  EllipsisHorizontalIcon,
  MagnifyingGlassIcon,
} from '@heroicons/react/24/outline';
import { CircleButton } from './circle-button';

export function ProfileBannerActions() {
  return (
    <div className="flex gap-2 sm:gap-3">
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
