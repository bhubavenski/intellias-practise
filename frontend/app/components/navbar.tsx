import { Link } from 'react-router';
import { useAuth } from '~/features/auth/auth-provider';
import { LogOutButton } from '~/features/auth/log-out-button';
import { imageUrl } from '~/features/image/image.data';
import { Avatar } from './avatar';
import { LogoMark } from './logo-mark';
import { ButtonLink } from './ui/button';

type NavItem = { label: string; to?: string };

/** An item without `to` is a placeholder for a section that doesn't exist: plain text, not a link. */
export const NAV_ITEMS: NavItem[] = [
  { label: 'Feed', to: '/feed' },
  { label: 'Library', to: '/library' },
  { label: 'Create Post', to: '/posts/new' },
  { label: 'Example' },
];

/**
 * The links on the right depend on the session, which loads after the page: until then there are
 * none. Both sides take the same share of the width, so the items in the middle stay put.
 */
export function Navbar() {
  const { status, user } = useAuth();
  const avatarUrl = user?.avatar ? imageUrl(user.avatar.id) : undefined;
  const isSignedIn = status === 'signed-in';
  const isSignedOut = status === 'signed-out';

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
              <li key={index}>
                {item.to ? (
                  <Link to={item.to} className="transition-colors hover:text-ink-950">
                    {item.label}
                  </Link>
                ) : (
                  item.label
                )}
              </li>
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
                className="block shrink-0 rounded-full transition hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-950"
              >
                <Avatar url={avatarUrl} className="size-10" />
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
