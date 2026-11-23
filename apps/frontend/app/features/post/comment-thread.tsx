import { ChevronDownIcon } from '@heroicons/react/24/solid';
import { useState } from 'react';
import type { Comment } from '~/api/generated';
import { CommentComposer } from './comment-composer';
import { CommentItem } from './comment-item';
import { CommentReplies } from './comment-replies';

/** A comment on a post, with its replies, which load when they're opened. */
export function CommentThread({ comment, onCommentAdded, onCommentsDeleted }: CommentThreadProps) {
  const [isShowingReplies, setIsShowingReplies] = useState(false);
  const [isReplying, setIsReplying] = useState(false);
  const { id, postId, replyCount } = comment;
  const hasReplies = replyCount > 0;
  const repliesNoun = replyCount === 1 ? 'Reply' : 'Replies';
  const repliesLabel = `${isShowingReplies ? 'Hide' : 'See'} ${replyCount} ${repliesNoun}`;
  const chevronClassName = `size-4 transition ${isShowingReplies ? 'rotate-180' : ''}`;

  return (
    <CommentItem comment={comment} onReply={toggleReplyComposer} onDeleted={countDeletedThread}>
      {isReplying && (
        <div className="mt-4">
          <CommentComposer
            postId={postId}
            parentCommentId={id}
            label="Write your reply"
            placeholder="Write your reply here..."
            rows={2}
            onAdded={showNewReply}
          />
        </div>
      )}
      {hasReplies && (
        <button
          type="button"
          aria-expanded={isShowingReplies}
          onClick={toggleReplies}
          className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded text-base font-semibold text-comment-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-comment-accent"
        >
          <ChevronDownIcon aria-hidden className={chevronClassName} />
          {repliesLabel}
        </button>
      )}
      {isShowingReplies && <CommentReplies commentId={id} onReplyDeleted={countDeletedReply} />}
    </CommentItem>
  );

  function toggleReplyComposer() {
    setIsReplying((isOpen) => !isOpen);
  }

  function toggleReplies() {
    setIsShowingReplies((isShown) => !isShown);
  }

  function countDeletedThread() {
    onCommentsDeleted(1 + replyCount);
  }

  function countDeletedReply() {
    onCommentsDeleted(1);
  }

  function showNewReply() {
    setIsReplying(false);
    setIsShowingReplies(true);
    onCommentAdded();
  }
}

type CommentThreadProps = {
  comment: Comment;
  onCommentAdded: () => void;
  onCommentsDeleted: (count: number) => void;
};
