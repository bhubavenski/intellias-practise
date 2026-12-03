import type { ReactNode } from 'react';
import { Navbar } from '~/components/navbar';

export function ProfilePage({ isLoading, children }: ProfilePageProps) {
  return (
    <div className="min-h-screen bg-white font-display text-ink-950">
      <Navbar />
      <main aria-busy={isLoading} className="mb-2 font-profile sm:mb-3">
        <div className="rounded-[30px] p-2 sm:rounded-[46px] sm:p-2.5">{children}</div>
      </main>
    </div>
  );
}

type ProfilePageProps = { isLoading: boolean; children: ReactNode };
