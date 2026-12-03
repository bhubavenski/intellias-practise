import { Menu, MenuButton, MenuItem, MenuItems } from '@headlessui/react';
import { EllipsisHorizontalIcon, PencilSquareIcon, TrashIcon } from '@heroicons/react/24/outline';
import { Link } from 'react-router';

const ITEM_CLASS =
  'flex w-full cursor-pointer items-center gap-3 px-4 py-2.5 text-left text-base data-focus:bg-neutral-100';

/** What the author can do with their post, behind a "…" button. */
export function PostMenu({ postId, isRepost, onDelete, className = '' }: PostMenuProps) {
  const editPath = `/posts/${postId}/edit`;

  return (
    <Menu as="div" className={className}>
      <MenuButton
        aria-label="More actions for your post"
        className="grid size-9 cursor-pointer place-items-center rounded-full bg-white/90 text-neutral-700 shadow-sm hover:text-black focus-visible:outline-2 focus-visible:outline-neutral-900"
      >
        <EllipsisHorizontalIcon aria-hidden className="size-6" />
      </MenuButton>
      <MenuItems
        modal={false}
        anchor="bottom end"
        className="z-20 w-44 overflow-hidden rounded-2xl border border-neutral-200 bg-white py-1 text-neutral-900 shadow-lg [--anchor-gap:0.5rem] focus:outline-none"
      >
        {!isRepost && (
          <MenuItem>
            <Link to={editPath} className={ITEM_CLASS}>
              <PencilSquareIcon aria-hidden className="size-5" />
              Edit
            </Link>
          </MenuItem>
        )}
        <MenuItem>
          <button type="button" onClick={onDelete} className={`${ITEM_CLASS} text-red-600`}>
            <TrashIcon aria-hidden className="size-5" />
            Delete
          </button>
        </MenuItem>
      </MenuItems>
    </Menu>
  );
}

type PostMenuProps = {
  postId: number;
  /** A repost has nothing of its own to edit, so it's only deleted. */
  isRepost: boolean;
  onDelete: () => void;
  className?: string;
};
