import { Avatar } from '~/components/avatar';
import { LogOutButton } from '~/features/auth/log-out-button';

type ProfileCardProps = { name: string; avatarUrl?: string };

export function ProfileCard({ name, avatarUrl }: ProfileCardProps) {
  return (
    <section className="flex flex-col items-start gap-6 rounded-3xl border border-line bg-white p-6 shadow-card sm:flex-row sm:items-center sm:p-8">
      <Avatar url={avatarUrl} className="size-20" />
      <h1 className="flex-1 text-3xl leading-tight tracking-tight">
        <span className="block text-base text-neutral-400">Signed in as</span> {name}
      </h1>
      <LogOutButton alertClassName="left-0 sm:right-0 sm:left-auto" />
    </section>
  );
}
