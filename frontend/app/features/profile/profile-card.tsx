import type { ReactNode } from 'react';
import { Avatar } from '~/components/avatar';

type ProfileCardProps = {
  name: string;
  /** The muted part of the heading, above the name. */
  caption: string;
  avatarUrl?: string;
  /** The page's actions for this profile, at the end of the card. */
  children?: ReactNode;
};

export function ProfileCard({ name, caption, avatarUrl, children }: ProfileCardProps) {
  return (
    <section className="flex flex-col items-start gap-6 rounded-3xl border border-line bg-white p-6 shadow-card sm:flex-row sm:items-center sm:p-8">
      <Avatar url={avatarUrl} className="size-20" />
      <h1 className="flex-1 text-3xl leading-tight tracking-tight wrap-anywhere">
        <span className="block text-base text-neutral-400">{caption}</span> {name}
      </h1>
      {children}
    </section>
  );
}
