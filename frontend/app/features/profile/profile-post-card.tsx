import { ArrowUpRightIcon, BookOpenIcon } from "@heroicons/react/24/outline";
import { Link } from "react-router";
import type { Post } from "~/api/generated";
import { imageUrl } from "~/features/image/image.data";
import { MarkdownText } from "~/features/post/markdown-text";

type ProfilePostCardProps = { post: Post };

export function ProfilePostCard({ post }: ProfilePostCardProps) {
  // A repost shows what it reposts.
  const shown = post.repostOf ?? post;
  const title = shown.title;
  const preview = shown.summary ?? <MarkdownText markdown={shown.body} />;
  const coverUrl = shown.coverImage ? imageUrl(shown.coverImage.id) : undefined;
  const postPath = `/posts/${post.id}`;
  const stretchedLinkClass = "after:absolute after:inset-0 after:content-['']";
  const book = shown.book;
  const bookUrl = book ? openLibraryUrl(book.openLibraryKey) : undefined;

  return (
    <article className="relative wrap-anywhere">
      <div className="aspect-[4/3] overflow-hidden rounded-3xl bg-profile-featured">
        {coverUrl ? (
          <img src={coverUrl} alt="" className="size-full object-cover" />
        ) : (
          <div className="grid size-full place-items-center bg-gradient-to-br from-neutral-100 to-neutral-300 text-neutral-500">
            <BookOpenIcon className="size-12" />
          </div>
        )}
      </div>
      {title && (
        <h3 className="mt-4 text-xl font-medium tracking-tight text-black">
          <Link to={postPath} className={stretchedLinkClass}>
            {title}
          </Link>
        </h3>
      )}
      <p className="mt-2 line-clamp-3 text-base text-neutral-500">
        {title ? (
          preview
        ) : (
          <Link to={postPath} className={stretchedLinkClass}>
            {preview}
          </Link>
        )}
      </p>
      {book && (
        <p className="mt-3 text-sm text-black">
          Book:{" "}
          <a
            href={bookUrl}
            target="_blank"
            rel="noreferrer"
            className="relative z-10 inline-flex items-center gap-1.5 font-medium underline-offset-4 hover:underline"
          >
            {book.title}
            <ArrowUpRightIcon className="size-3.5" />
          </a>
        </p>
      )}
    </article>
  );

  function openLibraryUrl(key: string) {
    return `https://openlibrary.org/works/${key}`;
  }
}
