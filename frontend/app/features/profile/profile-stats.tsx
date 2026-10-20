import { Fragment } from 'react';

export type ProfileStat = { label: string; value: string };

/** Numbers about a profile, spread across the width with lines between; two to a row on a phone. */
export function ProfileStats({ stats }: { stats: ProfileStat[] }) {
  const items = stats.map((stat, index) => ({ ...stat, hasLineBefore: index > 0 }));

  return (
    <dl className="grid grid-cols-2 gap-y-4 @xl:flex @xl:items-center @xl:justify-between">
      {items.map((item) => (
        <Fragment key={item.label}>
          {item.hasLineBefore && (
            <span aria-hidden="true" className="hidden h-6 w-px bg-profile-line @xl:block" />
          )}
          <div className="flex flex-col-reverse">
            <dt className="text-sm text-neutral-600">{item.label}</dt>
            <dd className="text-xl leading-7 font-semibold text-black">{item.value}</dd>
          </div>
        </Fragment>
      ))}
    </dl>
  );
}
