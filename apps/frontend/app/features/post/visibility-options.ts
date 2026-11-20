import { GlobeAltIcon, LockClosedIcon, UsersIcon } from '@heroicons/react/24/outline';
import type { ComponentType, SVGProps } from 'react';
import type { Visibility } from '~/api/generated';

export type VisibilityOption = {
  value: Visibility;
  label: string;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
};

const OPTIONS_BY_VISIBILITY: Record<Visibility, VisibilityOption> = {
  public: { value: 'public', label: 'Everyone', Icon: GlobeAltIcon },
  followers: { value: 'followers', label: 'Followers', Icon: UsersIcon },
  private: { value: 'private', label: 'Only me', Icon: LockClosedIcon },
};

export const VISIBILITY_OPTIONS: VisibilityOption[] = Object.values(OPTIONS_BY_VISIBILITY);

export function visibilityOption(visibility: Visibility): VisibilityOption {
  return OPTIONS_BY_VISIBILITY[visibility];
}
