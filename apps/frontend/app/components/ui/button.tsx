import type { ComponentProps } from 'react';
import { Link } from 'react-router';

const BASE =
  'inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-500 disabled:cursor-not-allowed disabled:opacity-60';

const VARIANTS = {
  primary:
    'bg-linear-to-b from-gold-300 to-gold-500 text-ink-950 shadow-cta hover:brightness-105',
  secondary: 'border border-line bg-white text-ink-950 shadow-soft hover:border-neutral-300',
  danger: 'bg-red-600 text-white shadow-soft hover:bg-red-700',
};

const SIZES = {
  md: 'h-10 px-4',
  lg: 'h-12 px-7',
};

export function buttonClasses({ variant = 'primary', size = 'md' }: ButtonStyle, className = '') {
  return `${BASE} ${VARIANTS[variant]} ${SIZES[size]} ${className}`;
}

/**
 * A primary button is for the one main action of a screen, a danger one for an action that can't be
 * undone, such as deleting the account; everything else is secondary.
 */
export function Button({
  variant,
  size,
  className,
  type = 'button',
  ...props
}: ButtonStyle & ComponentProps<'button'>) {
  return <button type={type} className={buttonClasses({ variant, size }, className)} {...props} />;
}

/** A link that looks like a `Button`. */
export function ButtonLink({
  variant,
  size,
  className,
  ...props
}: ButtonStyle & ComponentProps<typeof Link>) {
  return <Link className={buttonClasses({ variant, size }, className)} {...props} />;
}

type ButtonStyle = {
  variant?: 'primary' | 'secondary' | 'danger';
  size?: 'md' | 'lg';
};
