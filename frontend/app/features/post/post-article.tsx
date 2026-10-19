import { Link } from 'react-router';
import type { Post } from '~/api/generated';
import { Avatar } from '~/components/avatar';
import { imageUrl } from '~/features/image/image.data';
import { LikePostButton } from './like-post-button';
import { PostComments } from './post-comments';
import { RepostButton } from './repost-button';
import type { RepostState } from './post.hook';

const DATE_FORMAT = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: '2-digit',
  year: 'numeric',
});

type PostArticleProps = {
  post: Post;
  repostState: RepostState;
  onRepost: () => void;
  onSetLiked: (isLiked: boolean) => void;
};

/** A post on its own page: a dark header with the title and the summary, the cover across both. */
export function PostArticle({ post, repostState, onRepost, onSetLiked }: PostArticleProps) {
  const { author, title, summary, body, coverImage, createdAt, likeCount, likedByMe } = post;
  const authorPath = `/users/${author.id}`;
  const publishedOn = DATE_FORMAT.format(new Date(createdAt));
  const coverUrl = coverImage ? imageUrl(coverImage.id) : undefined;

  return (
    <article>
      <header className="bg-post-night px-4 pt-12 pb-10 text-white sm:px-8 lg:px-15 lg:pt-28">
        <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[1fr_minmax(0,33rem)] lg:gap-11">
          <div>
            <Link
              to={authorPath}
              className="inline-flex items-center gap-2.5 text-lg font-semibold text-post-accent hover:underline"
            >
              <Avatar className="size-8" />
              {author.name}
            </Link>
            <h1 className="mt-2 text-3xl leading-tight font-semibold sm:text-5xl lg:text-6xl">
              {title}
            </h1>
            <p className="mt-2 text-lg text-white/75">
              <time dateTime={createdAt}>{publishedOn}</time>
            </p>
          </div>
          <div className="flex flex-col gap-6 lg:gap-14">
            <div className="flex items-center gap-8 lg:justify-end">
              <LikePostButton likeCount={likeCount} likedByMe={likedByMe} onSetLiked={onSetLiked} />
              <RepostButton repostState={repostState} onRepost={onRepost} />
            </div>
            {summary && <p className="text-lg leading-loose text-white/85">{summary}</p>}
          </div>
        </div>
      </header>
      {coverUrl && (
        <div className="bg-[linear-gradient(to_bottom,var(--color-post-night)_68%,var(--color-post-paper)_68%)] px-4 sm:px-8 lg:px-15">
          <div className="mx-auto max-w-7xl">
            <img src={coverUrl} alt="" className="w-full lg:w-[61%]" />
          </div>
        </div>
      )}
      <div className="bg-post-paper px-4 py-12 sm:px-8 lg:py-28">
        <p className="mx-auto max-w-[55rem] text-lg leading-loose whitespace-pre-line text-ink-700">
          {body}
        </p>
      </div>
      <div className="bg-post-paper px-4 pb-16 sm:px-8 lg:pb-28">
        <PostComments key={post.id} postId={post.id} commentCount={post.commentCount} />
      </div>
    </article>
  );
}
