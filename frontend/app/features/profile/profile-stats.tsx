export type ProfileStat = { label: string; value: string };

const FIRST_ROW = 'flex flex-col-reverse pb-[18px]';
const SECOND_ROW = 'flex flex-col-reverse border-t-[1.5px] border-gray-200 pt-[18px]';

/** Numbers about a profile, two to a row, in a framed box. */
export function ProfileStats({ stats }: { stats: ProfileStat[] }) {
  const items = stats.map((stat, index) => ({ ...stat, className: rowClassName(index) }));

  return (
    <dl className="grid grid-cols-[10.25rem_1fr] rounded-[10px] border-[1.5px] border-gray-200 px-5 py-[18px]">
      {items.map((item) => (
        <div key={item.label} className={item.className}>
          <dt className="text-sm leading-5 text-gray-500">{item.label}</dt>
          <dd className="text-lg leading-6 font-semibold text-gray-900">{item.value}</dd>
        </div>
      ))}
    </dl>
  );

  function rowClassName(index: number) {
    return index < 2 ? FIRST_ROW : SECOND_ROW;
  }
}
