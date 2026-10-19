import { CommentItem } from './comment-item';
import { useReplies } from './comments.hook';

type CommentRepliesProps = { commentId: number };

export function CommentReplies({ commentId }: CommentRepliesProps) {
  const { status, comments, hasMore, isLoadingMore, loadMore } = useReplies(commentId, true);
  const isLoading = status === 'loading';

  return (
    <div aria-busy={isLoading} className="mt-6">
      {isLoading && <p className="text-base text-comment-muted">Loading replies…</p>}
      <ul className="flex flex-col gap-6">
        {comments.map((reply) => (
          <CommentItem key={reply.id} comment={reply} />
        ))}
      </ul>
      {hasMore && (
        <button
          type="button"
          onClick={loadMore}
          disabled={isLoadingMore}
          className="mt-4 cursor-pointer rounded text-base font-semibold text-comment-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-comment-accent disabled:cursor-default disabled:opacity-60"
        >
          Show more replies
        </button>
      )}
    </div>
  );
}
