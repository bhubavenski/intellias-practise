import { Fragment } from 'react';

export type ProfileStat = { label: string; value: string };

/** Numbers about a profile, spread across the width with lines between; two to a row on a phone. */
export function ProfileStats({ stats }: { stats: ProfileStat[] }) {
  const items = stats.map((stat, index) => ({ ...stat, hasLineBefore: index > 0 }));

  return (
    <div className="grid grid-cols-2 gap-y-4 @xl:flex @xl:items-center @xl:justify-between">
      {items.map((item) => (
        <Fragment key={item.label}>
          {item.hasLineBefore && (
            <span aria-hidden="true" className="hidden h-6 w-px bg-profile-line @xl:block" />
          )}
          <p className="flex flex-col">
            <span className="text-xl leading-7 font-semibold text-black">
              {item.value}
            </span>
            <span className="text-sm text-neutral-600">
              {item.label}
            </span>
          </p>
        </Fragment>
      ))}
    </div>
  );
}
