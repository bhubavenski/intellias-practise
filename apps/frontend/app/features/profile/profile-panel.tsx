import type { ReactNode } from 'react';
import { COLUMN, COLUMNS, PANEL, TABS_COLUMN } from './profile-layout';

type ProfilePanelProps = { overview: ReactNode; tabs: ReactNode };

/** The part of a profile under the cover: who the user is, and the tabs beside or under it. */
export function ProfilePanel({ overview, tabs }: ProfilePanelProps) {
  return (
    <div className={PANEL}>
      <div className={COLUMNS}>
        <div className={COLUMN}>{overview}</div>
        <div className={TABS_COLUMN}>{tabs}</div>
      </div>
    </div>
  );
}
