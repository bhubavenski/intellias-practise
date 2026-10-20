import {
  ChevronRightIcon,
  DocumentTextIcon,
  HeartIcon,
  UserGroupIcon,
  UserIcon,
} from '@heroicons/react/24/outline';
import { Link } from 'react-router';
import type { UserListItem } from '~/api/generated';
import { Avatar } from '~/components/avatar';
import { includesTagName } from '~/features/catalog/tag-names';
import { imageUrl } from '~/features/image/image.data';

const MAX_SHOWN_CHIPS = 3;

/** About two lines of the card's width; the clamp in the markup catches the wider letters. */
const BIO_PREVIEW_LENGTH = 90;

const COMPACT_NUMBER = new Intl.NumberFormat('en-US', { notation: 'compact' });

const CHIP_CLASS = 'inline-flex h-7 max-w-full items-center gap-1 rounded-md px-2.5 text-sm';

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
 * A reader found by the search: their avatar, name and the start of their bio, a few of their
 * interests and authors, the chosen ones first and marked, and their numbers along the bottom. The
 * whole card opens the profile.
 */
export function ReaderCard({ item, chosenTagNames, chosenAuthorKeys }: ReaderCardProps) {
  const { user, avatar } = item;
  const profilePath = `/users/${user.id}`;
  const aboutPath = `${profilePath}?tab=about`;
  const avatarUrl = avatar ? imageUrl(avatar.id) : undefined;
  const bioPreview = shortenBio(item.bio);
  const chips = toChips();
  const shownChips = chips.slice(0, MAX_SHOWN_CHIPS);
  const hasChips = chips.length > 0;
  const hasMoreChips = chips.length > shownChips.length;
  const moreChipsLabel = `See all of ${user.name}'s interests and authors`;
  const stats = [
    { label: 'followers', value: COMPACT_NUMBER.format(item.followerCount), Icon: UserGroupIcon },
    { label: 'posts', value: COMPACT_NUMBER.format(item.postCount), Icon: DocumentTextIcon },
    { label: 'likes', value: COMPACT_NUMBER.format(item.likeCount), Icon: HeartIcon },
  ];
  const stretchedLinkClass = "after:absolute after:inset-0 after:content-['']";

  return (
    <article className="relative flex h-full flex-col rounded-xl border border-neutral-200 bg-white transition hover:border-neutral-300 hover:shadow-sm">
      <div className="flex flex-1 flex-col items-center px-6 pt-8 pb-6 text-center">
        <Avatar url={avatarUrl} className="size-32" />
        <h2 className="mt-5 w-full truncate text-xl font-bold text-neutral-950">
          <Link to={profilePath} className={stretchedLinkClass}>
            {user.name}
          </Link>
        </h2>
        <p className="mt-1 line-clamp-2 min-h-10 text-sm text-neutral-500">{bioPreview}</p>
        {hasChips && (
          <ul
            aria-label="Interests and authors"
            className="mt-4 flex max-w-full flex-wrap justify-center gap-2"
          >
            {shownChips.map((chip) => (
              <li key={chip.key} className="max-w-full">
                <span className={chip.className}>
                  {chip.isAuthor && <UserIcon aria-hidden className="size-3.5 shrink-0" />}
                  <span className="truncate">{chip.label}</span>
                  {chip.isChosen && <span className="sr-only">, chosen</span>}
                </span>
              </li>
            ))}
            {hasMoreChips && (
              <li>
                <Link
                  to={aboutPath}
                  aria-label={moreChipsLabel}
                  className="relative z-10 flex size-7 items-center justify-center rounded-md bg-neutral-900 text-white transition hover:bg-black"
                >
                  <ChevronRightIcon aria-hidden className="size-4 stroke-2" />
                </Link>
              </li>
            )}
          </ul>
        )}
      </div>
      <dl className="grid grid-cols-3 divide-x divide-neutral-200 border-t border-neutral-200 py-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="flex items-center justify-center gap-2 text-base text-neutral-800"
          >
            <dt>
              <stat.Icon aria-hidden className="size-5 text-neutral-500" />
              <span className="sr-only">{stat.label}</span>
            </dt>
            <dd>{stat.value}</dd>
          </div>
        ))}
      </dl>
    </article>
  );

  /** Cut at the last whole word that fits, without its punctuation, and end with an ellipsis. */
  function shortenBio(bio: string) {
    if (bio.length <= BIO_PREVIEW_LENGTH) return bio;

    const cut = bio.slice(0, BIO_PREVIEW_LENGTH);
    const lastSpace = cut.lastIndexOf(' ');
    const wholeWords = lastSpace > 0 ? cut.slice(0, lastSpace) : cut;
    // "to." would end as "to.…".
    return `${wholeWords.replace(/[\s.,;:!?-]+$/, '')}…`;
  }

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
