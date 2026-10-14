import { EnvelopeIcon, UserPlusIcon } from '@heroicons/react/24/outline';

const FOCUS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700';
const ICON_BUTTON = `grid size-[37px] cursor-pointer place-items-center rounded-[5px] border-[1.5px] border-gray-300 text-gray-900 transition hover:bg-gray-50 ${FOCUS}`;
const MAIN_BUTTON = `h-[37px] cursor-pointer rounded-[5px] bg-blue-700 px-4 text-[15px] font-medium text-white transition hover:bg-blue-800 ${FOCUS}`;

export function ProfileActions() {
  return (
    <div className="flex items-center gap-2.5">
      <button type="button" aria-label="Message" className={ICON_BUTTON}>
        <EnvelopeIcon className="size-[18px]" />
      </button>
      <button type="button" aria-label="Add friend" className={ICON_BUTTON}>
        <UserPlusIcon className="size-[18px]" />
      </button>
      <button type="button" className={MAIN_BUTTON}>
        Follow
      </button>
    </div>
  );
}
