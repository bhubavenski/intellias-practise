import { UserIcon } from '@heroicons/react/24/outline';
import { Link } from 'react-router';
import type { UserListItem } from '~/api/generated';
import { Avatar } from '~/components/avatar';
import { includesTagName } from '~/features/catalog/tag-names';
import { imageUrl } from '~/features/image/image.data';
import { ReaderFollowButton } from './reader-follow-button';

const MAX_SHOWN_CHIPS = 6;

const CHIP_CLASS = 'inline-flex h-7 items-center gap-1 rounded-full px-3 text-sm';

type ReaderChip = {
  key: string;
  label: string;
  isAuthor: boolean;
  isChosen: boolean;
  className: string;
};

type ReaderCardProps = {
  item: UserListItem;
  chosenTagNames: string[];
  chosenAuthorKeys: string[];
};

/**
 * A reader found by the search: their followers, name and bio, their interests and authors, the
 * chosen ones first and marked, and their avatar on the side. The whole card opens the profile;
 * the follow button lies above that link.
 */
export function ReaderCard({ item, chosenTagNames, chosenAuthorKeys }: ReaderCardProps) {
  const { user, bio, avatar, followerCount, followedByMe } = item;
  const profilePath = `/users/${user.id}`;
  const avatarUrl = avatar ? imageUrl(avatar.id) : undefined;
  const followers = followerCount === 1 ? '1 follower' : `${followerCount} followers`;
  const chips = toChips();
  const shownChips = chips.slice(0, MAX_SHOWN_CHIPS);
  const hiddenChipCount = chips.length - shownChips.length;
  const hasChips = chips.length > 0;
  const stretchedLinkClass = "after:absolute after:inset-0 after:content-['']";

  return (
    <article className="relative border-b border-neutral-200 py-8 wrap-anywhere">
      <div className="flex gap-6 sm:gap-14">
        <div className="min-w-0 flex-1">
          <p className="text-sm text-neutral-500">{followers}</p>
          <h2 className="mt-2 text-xl leading-tight font-bold tracking-tight text-neutral-950 sm:text-[1.75rem]">
            <Link to={profilePath} className={stretchedLinkClass}>
              {user.name}
            </Link>
          </h2>
          {bio && <p className="mt-2 line-clamp-2 text-base text-neutral-500 sm:text-lg">{bio}</p>}
          {hasChips && (
            <ul aria-label="Interests and authors" className="mt-5 flex flex-wrap gap-2">
              {shownChips.map((chip) => (
                <li key={chip.key}>
                  <span className={chip.className}>
                    {chip.isAuthor && <UserIcon aria-hidden className="size-3.5" />}
                    {chip.label}
                    {chip.isChosen && <span className="sr-only">, chosen</span>}
                  </span>
                </li>
              ))}
              {hiddenChipCount > 0 && (
                <li className="inline-flex h-7 items-center px-1 text-sm text-neutral-500">
                  +{hiddenChipCount} more
                </li>
              )}
            </ul>
          )}
          <div className="relative z-10 mt-6 w-fit">
            <ReaderFollowButton userId={user.id} isFollowed={followedByMe} />
          </div>
        </div>
        <Avatar url={avatarUrl} className="mt-7 size-16 self-start sm:size-24" />
      </div>
    </article>
  );

  function toChips(): ReaderChip[] {
    const interests = item.interests.map((tag) =>
      makeChip(`tag-${tag.id}`, tag.name, false, includesTagName(chosenTagNames, tag.name))
    );
    const authors = item.followedAuthors.map((author) =>
      makeChip(
        `author-${author.id}`,
        author.name,
        true,
        chosenAuthorKeys.includes(author.openLibraryKey)
      )
    );
    const all = [...interests, ...authors];
    return [...all.filter((chip) => chip.isChosen), ...all.filter((chip) => !chip.isChosen)];
  }

  function makeChip(key: string, label: string, isAuthor: boolean, isChosen: boolean): ReaderChip {
    const colors = isChosen ? 'bg-neutral-900 text-white' : 'bg-neutral-100 text-neutral-700';
    return { key, label, isAuthor, isChosen, className: `${CHIP_CLASS} ${colors}` };
  }
}
