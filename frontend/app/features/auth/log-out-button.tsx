import { Button } from '~/components/ui/button';
import { ErrorAlert } from '~/components/ui/error-alert';
import { useLogOut } from './auth.hook';

type LogOutButtonProps = {
  /** Places the error of a failed log out, which shows under the button, over what's below. */
  alertClassName: string;
};

export function LogOutButton({ alertClassName }: LogOutButtonProps) {
  const { logOut, isLoggingOut, error } = useLogOut();
  const label = isLoggingOut ? 'Logging out…' : 'Log out';
  const errorClassName = `absolute top-full mt-2 w-72 shadow-card ${alertClassName}`;

  return (
    <div className="relative">
      <Button variant="secondary" onClick={logOut} disabled={isLoggingOut}>
        {label}
      </Button>
      {error && <ErrorAlert className={errorClassName}>{error}</ErrorAlert>}
    </div>
  );
}
