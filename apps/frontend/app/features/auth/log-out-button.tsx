import { Button } from '~/components/ui/button';
import { useLogOut } from './auth.hook';

export function LogOutButton() {
  const { logOut, isLoggingOut } = useLogOut();
  const label = isLoggingOut ? 'Logging out…' : 'Log out';

  return (
    <Button variant="secondary" onClick={logOut} disabled={isLoggingOut}>
      {label}
    </Button>
  );
}
