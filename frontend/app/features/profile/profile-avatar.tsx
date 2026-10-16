import { Avatar } from '~/components/avatar';

/** The large avatar of a profile, in a white ring, with an online dot. */
export function ProfileAvatar() {
  return (
    <span className="relative block w-fit rounded-full bg-white p-1">
      <Avatar className="size-24" />
      <span className="absolute right-1.5 bottom-1.5 size-4 rounded-full bg-emerald-500 ring-[3px] ring-white">
        <span className="sr-only">Online</span>
      </span>
    </span>
  );
}
