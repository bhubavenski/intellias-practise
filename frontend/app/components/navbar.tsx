import { Link } from 'react-router';
import { LogoMark } from './logo-mark';
import { ButtonLink } from './ui/button';

export const DEFAULT_AVATAR_URL = '/avatars/dog-with-book.svg';

/** Placeholders until the app's sections exist: plain text, not links. */
export const NAV_ITEMS = ['Example', 'Example', 'Example', 'Example'];

/**
 * The default avatar is a tall drawing of the whole dog. Zoomed out from the top, it shows the dog
 * from its ears down to the book and the collar. Any other avatar fills the circle.
 */
const DEFAULT_AVATAR_FRAME = 'object-contain object-top origin-top translate-y-[6%] scale-[1.35]';

export function Navbar({ avatarUrl = DEFAULT_AVATAR_URL }: { avatarUrl?: string }) {
  const avatarFrame = avatarUrl === DEFAULT_AVATAR_URL ? DEFAULT_AVATAR_FRAME : 'object-cover';

  return (
    <header className="sticky top-0 z-50 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          to="/"
          aria-label="Library Community home"
          className="flex items-center gap-2 text-ink-950"
        >
          <LogoMark className="size-7" />
          <span className="hidden text-lg font-medium tracking-tight sm:inline">
            Library Community
          </span>
        </Link>

        <nav aria-label="Main" className="hidden md:block">
          <ul className="flex items-center gap-8 text-sm text-ink-700">
            {NAV_ITEMS.map((item, index) => (
              <li key={index}>{item}</li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-3 sm:gap-5">
          <Link
            to="/register?tab=login"
            className="hidden text-sm text-ink-700 transition-colors hover:text-ink-950 sm:inline"
          >
            Sign in
          </Link>
          <ButtonLink to="/register" variant="secondary">
            Join the community
          </ButtonLink>
          <Link
            to="/profile"
            aria-label="Profile"
            className="block size-10 shrink-0 overflow-hidden rounded-full bg-neutral-200 ring-1 ring-black/5 transition hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-950"
          >
            <img
              src={avatarUrl}
              alt=""
              className={`size-full ${avatarFrame}`}
            />
          </Link>
        </div>
      </div>
    </header>
  );
}
