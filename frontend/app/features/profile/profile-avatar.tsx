import { Avatar } from '~/components/avatar';
import { AVATAR_SIZE } from './profile-layout';

const RING = `relative block rounded-full bg-white p-1 ${AVATAR_SIZE}`;

/** The large avatar of a profile, in a white ring, with an online dot on its edge. */
export function ProfileAvatar() {
  return (
    <span className={RING}>
      <Avatar className="size-full" />
      <span className="absolute right-1.5 bottom-1.5 size-5 rounded-full border-[3px] border-white bg-profile-online @xl:right-2 @xl:bottom-2 @xl:size-6">
        <span className="sr-only">Online</span>
      </span>
    </span>
  );
}
