import { ArrowUpRightIcon, BookOpenIcon } from '@heroicons/react/24/outline';
import type { Post } from '~/api/generated';
import { CONFIG } from '~/config';

type ProfilePostCardProps = { post: Post };

export function ProfilePostCard({ post }: ProfilePostCardProps) {
  // A repost shows what it reposts.
  const shown = post.repostOf ?? post;
  const title = shown.title;
  const preview = shown.summary ?? shown.body;
  const coverUrl = shown.coverImage ? imageUrl(shown.coverImage.id) : undefined;
  const book = shown.book;
  const bookUrl = book ? openLibraryUrl(book.openLibraryKey) : undefined;

  return (
    <article>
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
          {title}
        </h3>
      )}
      <p className="mt-2 line-clamp-3 text-base text-neutral-500">{preview}</p>
      {book && (
        <p className="mt-3 text-sm text-black">
          Book:{' '}
          <a
            href={bookUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 font-medium underline-offset-4 hover:underline"
          >
            {book.title}
            <ArrowUpRightIcon className="size-3.5" />
          </a>
        </p>
      )}
    </article>
  );

  function imageUrl(imageId: string) {
    return `${CONFIG.VITE_API_URL}/images/${imageId}`;
  }

  function openLibraryUrl(key: string) {
    return `https://openlibrary.org/works/${key}`;
  }
}
