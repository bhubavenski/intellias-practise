import type { Visibility } from '~/api/generated';
import { visibilityOption } from './visibility-options';

/** Who sees a post, as an icon and a word. */
export function VisibilityBadge({ visibility, className = '' }: VisibilityBadgeProps) {
  const { label, Icon } = visibilityOption(visibility);

  return (
    <span className={`inline-flex items-center gap-1 ${className}`}>
      <Icon aria-hidden className="size-4" />
      {label}
    </span>
  );
}

type VisibilityBadgeProps = { visibility: Visibility; className?: string };
