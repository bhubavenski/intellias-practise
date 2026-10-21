import { useState } from 'react';
import { CommentComposer } from './comment-composer';
import { CommentThread } from './comment-thread';
import { usePostComments } from './comments.hook';

const COUNT_FORMAT = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

type PostCommentsProps = { postId: number; commentCount: number };

export function PostComments({ postId, commentCount }: PostCommentsProps) {
  const [countChange, setCountChange] = useState(0);
  const { status, comments, hasMore, isLoadingMore, loadMore } = usePostComments(postId);
  const count = COUNT_FORMAT.format(commentCount + countChange);
  const isLoading = status === 'loading';
  const hasNoComments = status === 'loaded' && comments.length === 0;

  return (
    <section aria-labelledby="comments-heading" className="mx-auto max-w-[55rem]">
      <h2 id="comments-heading" className="text-2xl font-semibold text-ink-950">
        Comments ({count})
      </h2>
      <div className="mt-8">
        <CommentComposer
          postId={postId}
          parentCommentId={null}
          label="Write your comment"
          placeholder="Write your comments here..."
          rows={4}
          onAdded={countAddedComment}
        />
      </div>
      <div aria-busy={isLoading} className="mt-10">
        {isLoading && <p className="text-base text-comment-muted">Loading comments…</p>}
        {hasNoComments && (
          <p className="text-base text-comment-muted">
            No comments yet. Be the first to write one.
          </p>
        )}
        <ul className="flex flex-col gap-10">
          {comments.map((comment) => (
            <CommentThread
              key={comment.id}
              comment={comment}
              onCommentAdded={countAddedComment}
              onCommentsDeleted={countDeletedComments}
            />
          ))}
        </ul>
        {hasMore && (
          <button
            type="button"
            onClick={loadMore}
            disabled={isLoadingMore}
            className="mt-8 cursor-pointer rounded text-base font-semibold text-comment-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-comment-accent disabled:cursor-default disabled:opacity-60"
          >
            Show more comments
          </button>
        )}
      </div>
    </section>
  );

  function countAddedComment() {
    setCountChange((change) => change + 1);
  }

  function countDeletedComments(deletedCount: number) {
    setCountChange((change) => change - deletedCount);
  }
}
