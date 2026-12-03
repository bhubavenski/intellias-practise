import { Menu, MenuButton, MenuItem, MenuItems } from '@headlessui/react';
import { EllipsisVerticalIcon, PencilSquareIcon, TrashIcon } from '@heroicons/react/24/outline';

const ITEM_CLASS_NAME =
  'flex w-full cursor-pointer items-center gap-3 px-4 py-2.5 text-left text-base text-ink-950 data-focus:bg-comment-box';

/** What the author of a comment can do with it. */
export function CommentMenu({ onEdit, onDelete }: CommentMenuProps) {
  return (
    <Menu as="div" className="relative">
      <MenuButton
        aria-label="More actions for your comment"
        className="-mt-1 cursor-pointer rounded text-comment-muted hover:text-ink-950 focus-visible:outline-2 focus-visible:outline-comment-accent"
      >
        <EllipsisVerticalIcon aria-hidden className="size-6" />
      </MenuButton>
      <MenuItems modal={false} className="absolute right-0 z-10 mt-2 w-44 overflow-hidden rounded-2xl border border-comment-box-line bg-white py-1 shadow-lg focus:outline-none">
        <MenuItem>
          <button type="button" onClick={onEdit} className={ITEM_CLASS_NAME}>
            <PencilSquareIcon aria-hidden className="size-5" />
            Edit
          </button>
        </MenuItem>
        <MenuItem>
          <button type="button" onClick={onDelete} className={`${ITEM_CLASS_NAME} text-red-600`}>
            <TrashIcon aria-hidden className="size-5" />
            Delete
          </button>
        </MenuItem>
      </MenuItems>
    </Menu>
  );
}

type CommentMenuProps = { onEdit: () => void; onDelete: () => void };
