import type { ComponentType } from 'react';
import { Folder } from '~/components/ui/folder';
import { Tile } from '~/components/ui/tile';

export function RatingsCard({ ratings }: { ratings: Rating[] }) {
  return (
    <div className="w-[23rem]">
      <Folder title="Rated beyond likes" className="-rotate-3 pb-16">
        <div className="flex justify-center gap-3 pt-1">
          {ratings.map((rating) => (
            <RatingTile key={rating.label} rating={rating} />
          ))}
        </div>
      </Folder>
    </div>
  );
}

function RatingTile({ rating }: { rating: Rating }) {
  const { label, value, icon: Icon, tilt } = rating;
  const tileClassName = `size-24 ${tilt}`;

  return (
    <Tile className={tileClassName}>
      <span className="flex flex-col items-center gap-0.5">
        <Icon className="size-5 text-gold-500" />
        <span className="text-xl leading-6 font-medium text-ink-950">{value}</span>
        <span className="text-[10px] text-ink-400">{label}</span>
      </span>
    </Tile>
  );
}

export type Rating = {
  label: string;
  value: string;
  icon: ComponentType<{ className?: string }>;
  tilt: string;
};
