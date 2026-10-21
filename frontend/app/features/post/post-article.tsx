import type { Post } from '~/api/generated';
import { imageUrl } from '~/features/image/image.data';
import { LikePostButton } from './like-post-button';
import { PostComments } from './post-comments';
import { PostContent } from './post-content';
import { RepostButton } from './repost-button';
import type { RepostState } from './post.hook';

type PostArticleProps = {
  post: Post;
  repostState: RepostState;
  onRepost: () => void;
  onSetLiked: (isLiked: boolean) => void;
};

/** A post on its own page, with its comments under it. */
export function PostArticle({ post, repostState, onRepost, onSetLiked }: PostArticleProps) {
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
          <div className="flex items-center gap-8 lg:justify-end">
            <LikePostButton likeCount={likeCount} likedByMe={likedByMe} onSetLiked={onSetLiked} />
            <RepostButton repostState={repostState} onRepost={onRepost} />
          </div>
        }
      />
      <div className="bg-post-paper px-4 pb-16 sm:px-8 lg:pb-28">
        <PostComments key={post.id} postId={post.id} commentCount={post.commentCount} />
      </div>
    </article>
  );
}
