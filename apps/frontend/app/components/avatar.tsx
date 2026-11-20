export const DEFAULT_AVATAR_URL = '/avatars/dog-with-book.svg';

/**
 * The default avatar is a tall drawing of the whole dog. Zoomed out from the top, it shows the dog
 * from its ears down to the book and the collar. Any other avatar fills the circle.
 */
const DEFAULT_AVATAR_FRAME = 'object-contain object-top origin-top translate-y-[6%] scale-[1.35]';

type AvatarProps = { url?: string; className?: string };

/** A user's picture in a circle, decorative: name the link or the text around it instead. */
export function Avatar({ url = DEFAULT_AVATAR_URL, className = '' }: AvatarProps) {
  const frame = url === DEFAULT_AVATAR_URL ? DEFAULT_AVATAR_FRAME : 'object-cover';
  const circleClassName = `block shrink-0 overflow-hidden rounded-full bg-neutral-200 ring-1 ring-black/5 ${className}`;
  const imageClassName = `size-full ${frame}`;

  return (
    <span className={circleClassName}>
      <img src={url} alt="" className={imageClassName} />
    </span>
  );
}
