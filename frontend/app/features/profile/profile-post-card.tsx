import { BookOpenIcon } from "@heroicons/react/24/outline";
import { Link } from "react-router";
import type { Post } from "~/api/generated";
import { imageUrl } from "~/features/image/image.data";
import { MarkdownText } from "~/features/post/markdown-text";
import { PostMenu } from "~/features/post/post-menu";
import { VisibilityBadge } from "~/features/post/visibility-badge";
import { PostBookLink } from "./post-book-link";

type ProfilePostCardProps = {
  post: Post;
  /** Adds the "…" menu with Edit and Delete, as on the user's own profile. */
  onDelete?: (post: Post) => void;
};

export function ProfilePostCard({ post, onDelete }: ProfilePostCardProps) {
  // A repost shows what it reposts.
  const shown = post.repostOf ?? post;
  const title = shown.title;
  const preview = shown.summary ?? <MarkdownText markdown={shown.body} />;
  const coverUrl = shown.coverImage ? imageUrl(shown.coverImage.id) : undefined;
  const postPath = `/posts/${post.id}`;
  const stretchedLinkClass = "after:absolute after:inset-0 after:content-['']";
  const book = shown.book;
  const isHidden = post.visibility !== "public";

  return (
    <article className="relative wrap-anywhere">
      <div className="relative aspect-[4/3] overflow-hidden rounded-3xl bg-profile-featured">
        {isHidden && (
          <VisibilityBadge
            visibility={post.visibility}
            className="absolute top-3 left-3 rounded-full bg-white/90 px-2.5 py-1 text-sm font-medium text-neutral-800 shadow-sm"
          />
        )}
        {onDelete && (
          <PostMenu
            postId={post.id}
            isRepost={post.isRepost}
            onDelete={deletePost}
            className="absolute top-3 right-3 z-10"
          />
        )}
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
      {book && <PostBookLink book={book} />}
    </article>
  );

  function deletePost() {
    onDelete?.(post);
  }
}
