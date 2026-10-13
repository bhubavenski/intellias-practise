import { Button } from '~/components/ui/button';
import { ErrorAlert } from '~/components/ui/error-alert';
import { useLogOut } from './auth.hook';

/** Logs out and goes to the landing page; a failure shows under the button, over what's below. */
export function LogOutButton() {
  const { logOut, isLoggingOut, error } = useLogOut();
  const label = isLoggingOut ? 'Logging out…' : 'Log out';

  return (
    <div className="relative">
      <Button variant="secondary" onClick={logOut} disabled={isLoggingOut}>
        {label}
      </Button>
      {error && (
        <ErrorAlert className="absolute top-full right-0 mt-2 w-72 shadow-card">{error}</ErrorAlert>
      )}
    </div>
  );
}
