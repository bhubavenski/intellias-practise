import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { PostAuthor, Visibility } from '~/api/generated';
import { Avatar } from '~/components/avatar';
import { imageUrl } from '~/features/image/image.data';
import { MarkdownBody } from './markdown-body';
import { VisibilityBadge } from './visibility-badge';

const DATE_FORMAT = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: '2-digit',
  year: 'numeric',
});

/** A dark header with the title and the summary, the cover across both, then the body. */
export function PostContent({
  author,
  title,
  summary,
  body,
  coverUrl,
  createdAt,
  visibility,
  action,
}: PostContentProps) {
  const authorPath = `/users/${author.id}`;
  const avatarUrl = author.avatar ? imageUrl(author.avatar.id) : undefined;
  const publishedOn = DATE_FORMAT.format(new Date(createdAt));
  const isHidden = visibility !== 'public';

  return (
    <>
      <header className="bg-post-night px-4 pt-12 pb-10 text-white sm:px-8 lg:px-15 lg:pt-28">
        <div className="mx-auto grid max-w-7xl gap-8 wrap-anywhere lg:grid-cols-[1fr_minmax(0,33rem)] lg:gap-11">
          <div>
            <Link
              to={authorPath}
              className="inline-flex items-center gap-2.5 text-lg font-semibold text-post-accent hover:underline"
            >
              <Avatar url={avatarUrl} className="size-8" />
              {author.name}
            </Link>
            <h1 className="mt-2 text-3xl leading-tight font-semibold sm:text-5xl lg:text-6xl">
              {title}
            </h1>
            <p className="mt-2 flex flex-wrap items-center gap-x-3 text-lg text-white/75">
              <time dateTime={createdAt}>{publishedOn}</time>
              {isHidden && <VisibilityBadge visibility={visibility} />}
            </p>
          </div>
          <div className="flex flex-col gap-6 lg:gap-14">
            {action}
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
        <MarkdownBody
          markdown={body}
          className="mx-auto max-w-[55rem] leading-loose wrap-anywhere text-ink-700 prose-headings:font-semibold prose-headings:text-ink-950 prose-a:text-post-accent prose-strong:text-ink-950"
        />
      </div>
    </>
  );
}

type PostContentProps = {
  author: PostAuthor;
  title: string | null;
  summary: string | null;
  body: string;
  coverUrl?: string;
  createdAt: string;
  visibility: Visibility;
  /** Shows above the summary. */
  action?: ReactNode;
};
