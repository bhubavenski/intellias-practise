import type { ReactNode } from 'react';

type DetailTone = 'plain' | 'link';

type DetailChipProps = { icon: ReactNode; tone?: DetailTone; children: ReactNode };

const TONES: Record<DetailTone, { text: string; icon: string }> = {
  plain: { text: 'text-black', icon: 'text-neutral-800' },
  link: { text: 'text-profile-link', icon: 'text-profile-link/75' },
};

/** A fact about the user, such as where they live, after its icon in a gray pill. */
export function DetailChip({ icon, tone = 'plain', children }: DetailChipProps) {
  const styles = TONES[tone];
  const chipClassName = `flex h-10 items-center gap-2 rounded-full bg-profile-chip px-3.5 text-sm ${styles.text}`;
  const iconClassName = `size-4.5 [&>svg]:size-full ${styles.icon}`;

  return (
    <span className={chipClassName}>
      <span className={iconClassName}>{icon}</span>
      {children}
    </span>
  );
}
