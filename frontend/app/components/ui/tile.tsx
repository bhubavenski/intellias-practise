import type { ReactNode } from 'react';

type TileProps = { className?: string; children: ReactNode };

export function Tile({ className = '', children }: TileProps) {
  const tileClassName = `grid size-20 place-items-center rounded-2xl bg-white shadow-tile ${className}`;

  return <div className={tileClassName}>{children}</div>;
}
