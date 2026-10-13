import { Link } from 'react-router';
import { useAuth } from '~/features/auth/auth-provider';
import { LogOutButton } from '~/features/auth/log-out-button';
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

/**
 * The links on the right depend on the session, which loads after the page: until then there are
 * none. Both sides take the same share of the width, so the items in the middle stay put.
 */
export function Navbar({ avatarUrl = DEFAULT_AVATAR_URL }: { avatarUrl?: string }) {
  const { status } = useAuth();
  const isSignedIn = status === 'signed-in';
  const isSignedOut = status === 'signed-out';
  const avatarFrame = avatarUrl === DEFAULT_AVATAR_URL ? DEFAULT_AVATAR_FRAME : 'object-cover';
  const avatarClassName = `size-full ${avatarFrame}`;

  return (
    <header className="sticky top-0 z-50 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
        <div className="flex flex-1">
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
        </div>

        <nav aria-label="Main" className="hidden md:block">
          <ul className="flex items-center gap-8 text-sm text-ink-700">
            {NAV_ITEMS.map((item, index) => (
              <li key={index}>{item}</li>
            ))}
          </ul>
        </nav>

        <div className="flex flex-1 items-center justify-end gap-3 sm:gap-5">
          {isSignedOut && (
            <>
              <Link
                to="/register?tab=login"
                className="hidden text-sm text-ink-700 transition-colors hover:text-ink-950 sm:inline"
              >
                Sign in
              </Link>
              <ButtonLink to="/register" variant="secondary">
                Join the community
              </ButtonLink>
            </>
          )}
          {isSignedIn && (
            <>
              <LogOutButton />
              <Link
                to="/profile"
                aria-label="Profile"
                className="block size-10 shrink-0 overflow-hidden rounded-full bg-neutral-200 ring-1 ring-black/5 transition hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-950"
              >
                <img src={avatarUrl} alt="" className={avatarClassName} />
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
