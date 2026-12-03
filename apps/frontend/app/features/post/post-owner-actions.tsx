import { PencilSquareIcon, TrashIcon } from '@heroicons/react/24/outline';
import { Link } from 'react-router';

const ACTION_CLASS =
  'inline-flex cursor-pointer items-center gap-2 text-lg text-white/70 transition hover:text-white focus-visible:rounded focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-post-accent';

/** What the author can do with their post, on its page. */
export function PostOwnerActions({ postId, isRepost, onDelete }: PostOwnerActionsProps) {
  const editPath = `/posts/${postId}/edit`;

  return (
    <div className="flex items-center gap-8">
      {!isRepost && (
        <Link to={editPath} className={ACTION_CLASS}>
          <PencilSquareIcon aria-hidden className="size-5" />
          Edit
        </Link>
      )}
      <button type="button" onClick={onDelete} className={ACTION_CLASS}>
        <TrashIcon aria-hidden className="size-5" />
        Delete
      </button>
    </div>
  );
}

type PostOwnerActionsProps = {
  postId: number;
  /** A repost has nothing of its own to edit, so it's only deleted. */
  isRepost: boolean;
  onDelete: () => void;
};
