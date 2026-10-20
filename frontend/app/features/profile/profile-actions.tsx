import { EnvelopeIcon, PlusIcon, UserPlusIcon } from '@heroicons/react/24/outline';
import { CircleButton } from '~/components/ui/circle-button';

export function ProfileActions() {
  return (
    <div className="flex items-center gap-2.5">
      <button
        type="button"
        className="flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-neutral-900 px-4 text-sm font-medium text-white transition hover:bg-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
      >
        <PlusIcon className="size-4 stroke-2" />
        Follow
      </button>
      <CircleButton label="Message">
        <EnvelopeIcon className="size-5" />
      </CircleButton>
      <CircleButton label="Add friend">
        <UserPlusIcon className="size-5" />
      </CircleButton>
    </div>
  );
}
