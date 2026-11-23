import type { Post } from '~/api/generated';
import { imageUrl } from '~/features/image/image.data';
import { LikePostButton } from './like-post-button';
import { PostComments } from './post-comments';
import { PostContent } from './post-content';
import { PostOwnerActions } from './post-owner-actions';
import { RepostButton } from './repost-button';
import type { RepostState } from './post.hook';

/** A post on its own page, with its comments under it. */
export function PostArticle({ post, repostState, onRepost, onSetLiked, onDelete }: PostArticleProps) {
  const { author, title, summary, body, coverImage, createdAt, visibility, likeCount, likedByMe } =
    post;
  const coverUrl = coverImage ? imageUrl(coverImage.id) : undefined;

  return (
    <article>
      <PostContent
        author={author}
        title={title}
        summary={summary}
        body={body}
        coverUrl={coverUrl}
        createdAt={createdAt}
        visibility={visibility}
        action={
          <div className="flex flex-wrap items-center gap-x-8 gap-y-4 lg:justify-end">
            <LikePostButton likeCount={likeCount} likedByMe={likedByMe} onSetLiked={onSetLiked} />
            <RepostButton repostState={repostState} onRepost={onRepost} />
            {onDelete && (
              <PostOwnerActions postId={post.id} isRepost={post.isRepost} onDelete={onDelete} />
            )}
          </div>
        }
      />
      <div className="bg-post-paper px-4 pb-16 sm:px-8 lg:pb-28">
        <PostComments key={post.id} postId={post.id} commentCount={post.commentCount} />
      </div>
    </article>
  );
}

type PostArticleProps = {
  post: Post;
  repostState: RepostState;
  onRepost: () => void;
  onSetLiked: (isLiked: boolean) => void;
  /** Adds Edit and Delete, as on the author's own post. */
  onDelete?: () => void;
};
