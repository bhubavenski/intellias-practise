import type { ReactNode } from 'react';

type CircleVariant = 'white' | 'glass';

type CircleButtonProps = {
  label: string;
  variant?: CircleVariant;
  onClick?: () => void;
  disabled?: boolean;
  children: ReactNode;
};

type CircleLinkProps = { label: string; href: string; children: ReactNode };

const BASE =
  'grid shrink-0 cursor-pointer place-items-center rounded-full text-black transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black disabled:cursor-default disabled:opacity-60';

const VARIANTS: Record<CircleVariant, string> = {
  white:
    'size-10 border border-neutral-200 bg-white shadow-profile-button hover:bg-neutral-50',
  glass: 'size-10 bg-white/55 backdrop-blur-sm hover:bg-white/70',
};

export function CircleButton({
  label,
  variant = 'white',
  onClick,
  disabled = false,
  children,
}: CircleButtonProps) {
  const className = `${BASE} ${VARIANTS[variant]}`;

  return (
    <button
      type="button"
      aria-label={label}
      className={className}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
}

export function CircleLink({ label, href, children }: CircleLinkProps) {
  const className = `${BASE} ${VARIANTS.white}`;

  return (
    <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className={className}>
      {children}
    </a>
  );
}
