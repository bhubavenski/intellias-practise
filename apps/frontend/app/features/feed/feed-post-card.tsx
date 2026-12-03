import { ArrowPathRoundedSquareIcon } from '@heroicons/react/24/outline';
import { ChatBubbleOvalLeftIcon } from '@heroicons/react/24/solid';
import { Link } from 'react-router';
import { Avatar } from '~/components/avatar';
import { imageUrl } from '~/features/image/image.data';
import { MarkdownText } from '~/features/post/markdown-text';
import { VisibilityBadge } from '~/features/post/visibility-badge';
import { FeedLikeButton } from './feed-like-button';
import type { FeedItem } from './feed.hook';

const DATE_IN_THIS_YEAR = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });

const DATE_IN_ANOTHER_YEAR = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

/**
 * A post of the feed: its author, book and date, its title and summary, and its numbers, with its
 * cover on the side. The whole card opens the post; the links and the like button inside it lie
 * above that link.
 */
export function FeedPostCard({ item, onSetLiked }: FeedPostCardProps) {
  const { post, repostedBy } = item;
  const { author, book, title, visibility, likeCount, likedByMe, commentCount, repostCount } = post;
  const postPath = `/posts/${post.id}`;
  const authorPath = `/users/${author.id}`;
  const reposterPath = repostedBy ? `/users/${repostedBy.id}` : '';
  const bookPath = book ? `/books/${book.openLibraryKey}` : '';
  const avatarUrl = author.avatar ? imageUrl(author.avatar.id) : undefined;
  const coverUrl = post.coverImage ? imageUrl(post.coverImage.id) : undefined;
  const publishedOn = formatPublishedOn(post.createdAt);
  const preview = post.summary ?? <MarkdownText markdown={post.body} />;
  const stretchedLinkClass = "after:absolute after:inset-0 after:content-['']";
  const aboveCardLinkClass = 'relative z-10 hover:underline';
  const isHidden = visibility !== 'public';

  return (
    <article className="relative border-b border-neutral-200 py-8 wrap-anywhere">
      {repostedBy && (
        <p className="mb-4 flex items-center gap-2 text-sm text-neutral-500">
          <ArrowPathRoundedSquareIcon aria-hidden className="size-4" />
          <span>
            <Link to={reposterPath} className={`${aboveCardLinkClass} font-medium text-neutral-700`}>
              {repostedBy.name}
            </Link>{' '}
            reposted
          </span>
        </p>
      )}
      <div className="flex gap-6 sm:gap-14">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-neutral-500">
            <Avatar url={avatarUrl} className="size-6" />
            <Link to={authorPath} className={`${aboveCardLinkClass} ml-1 text-neutral-900`}>
              {author.name}
            </Link>
            {book && (
              <>
                <span>on</span>
                <Link to={bookPath} className={`${aboveCardLinkClass} text-neutral-900`}>
                  {book.title}
                </Link>
              </>
            )}
            <span aria-hidden>·</span>
            <time dateTime={post.createdAt}>{publishedOn}</time>
            {isHidden && (
              <>
                <span aria-hidden>·</span>
                <VisibilityBadge visibility={visibility} />
              </>
            )}
          </p>
          {title && (
            <h2 className="mt-3 text-xl leading-tight font-bold tracking-tight text-neutral-950 sm:text-[1.75rem]">
              <Link to={postPath} className={stretchedLinkClass}>
                {title}
              </Link>
            </h2>
          )}
          <p className="mt-2 line-clamp-2 text-base text-neutral-500 sm:text-lg">
            {title ? (
              preview
            ) : (
              <Link to={postPath} className={stretchedLinkClass}>
                {preview}
              </Link>
            )}
          </p>
          <div className="mt-6 flex items-center gap-6 text-sm text-neutral-500">
            <FeedLikeButton likeCount={likeCount} likedByMe={likedByMe} onSetLiked={setLiked} />
            <span className="flex items-center gap-1.5">
              <ChatBubbleOvalLeftIcon aria-hidden className="size-5 text-neutral-400" />
              {commentCount}
              <span className="sr-only"> comments</span>
            </span>
            <span className="flex items-center gap-1.5">
              <ArrowPathRoundedSquareIcon aria-hidden className="size-5" />
              {repostCount}
              <span className="sr-only"> reposts</span>
            </span>
          </div>
        </div>
        {coverUrl && (
          <img
            src={coverUrl}
            alt=""
            className="mt-8 aspect-[3/2] w-20 shrink-0 self-start rounded-sm object-cover sm:w-40"
          />
        )}
      </div>
    </article>
  );

  function setLiked(isLiked: boolean) {
    onSetLiked(post.id, isLiked);
  }

  function formatPublishedOn(createdAt: string) {
    const date = new Date(createdAt);
    const isThisYear = date.getFullYear() === new Date().getFullYear();
    return (isThisYear ? DATE_IN_THIS_YEAR : DATE_IN_ANOTHER_YEAR).format(date);
  }
}

type FeedPostCardProps = {
  item: FeedItem;
  onSetLiked: (postId: number, isLiked: boolean) => void;
};
