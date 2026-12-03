import { ChatBubbleOvalLeftEllipsisIcon, HandThumbUpIcon } from '@heroicons/react/24/outline';
import { HandThumbUpIcon as LikedHandThumbUpIcon } from '@heroicons/react/24/solid';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import type { Comment } from '~/api/generated';
import { Avatar } from '~/components/avatar';
import { useAuth } from '~/features/auth/auth-provider';
import { imageUrl } from '~/features/image/image.data';
import { CommentEditForm } from './comment-edit-form';
import { CommentMenu } from './comment-menu';
import { useCommentLike, useDeleteComment } from './comment-mutations.hook';
import { DeleteCommentDialog } from './delete-comment-dialog';

const DATE_FORMAT = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

const ACTION_CLASS_NAME =
  'inline-flex cursor-pointer items-center gap-2 rounded text-base font-medium text-ink-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-comment-accent';

export function CommentItem({ comment, onReply, onDeleted, children }: CommentItemProps) {
  const { user } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const { setLiked } = useCommentLike(comment);
  const { deleteComment, isDeleting } = useDeleteComment(comment, onDeleted);
  const { author, text, likeCount, likedByMe, createdAt } = comment;
  const authorPath = `/users/${author.id}`;
  const avatarUrl = author.avatar ? imageUrl(author.avatar.id) : undefined;
  const postedOn = DATE_FORMAT.format(new Date(createdAt));
  const isOwn = user?.id === author.id;
  const LikeIcon = likedByMe ? LikedHandThumbUpIcon : HandThumbUpIcon;

  return (
    <li className="flex items-start gap-4">
      <Avatar url={avatarUrl} className="size-11" />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-4">
          <p className="flex flex-wrap items-baseline gap-x-3">
            <Link to={authorPath} className="text-lg font-semibold text-ink-950 hover:underline">
              {author.name}
            </Link>
            <time dateTime={createdAt} className="text-sm text-ink-700">
              {postedOn}
            </time>
          </p>
          {isOwn && <CommentMenu onEdit={startEditing} onDelete={askToDelete} />}
        </div>
        {isEditing ? (
          <CommentEditForm comment={comment} onDone={stopEditing} />
        ) : (
          <p className="mt-2 text-base leading-relaxed whitespace-pre-line text-ink-700">{text}</p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2">
          <button
            type="button"
            aria-label="Like"
            aria-pressed={likedByMe}
            onClick={toggleLike}
            className={ACTION_CLASS_NAME}
          >
            <LikeIcon aria-hidden className="size-7" />
            {likeCount}
          </button>
          {onReply && (
            <button type="button" onClick={onReply} className={ACTION_CLASS_NAME}>
              <ChatBubbleOvalLeftEllipsisIcon aria-hidden className="size-7" />
              Reply
            </button>
          )}
        </div>
        {children}
      </div>
      <DeleteCommentDialog
        isOpen={isConfirmingDelete}
        isDeleting={isDeleting}
        onCancel={cancelDeletion}
        onConfirm={confirmDeletion}
      />
    </li>
  );

  function startEditing() {
    setIsEditing(true);
  }

  function stopEditing() {
    setIsEditing(false);
  }

  function askToDelete() {
    setIsConfirmingDelete(true);
  }

  function cancelDeletion() {
    if (!isDeleting) setIsConfirmingDelete(false);
  }

  function confirmDeletion() {
    deleteComment();
  }

  function toggleLike() {
    setLiked(!likedByMe);
  }
}

type CommentItemProps = {
  comment: Comment;
  /** Without it, there's no Reply button: a reply can't be replied to. */
  onReply?: () => void;
  /** Runs once the author has deleted the comment, whose replies go with it. */
  onDeleted?: () => void;
  /** What goes under the comment, such as its replies. */
  children?: ReactNode;
};
