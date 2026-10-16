import type { ReactNode } from 'react';

type FolderProps = { title?: string; className?: string; children?: ReactNode };

/** A card shaped like a paper folder, with a tab on its top left. */
export function Folder({ title, className = '', children }: FolderProps) {
  const folderClassName = `relative rounded-3xl rounded-tl-none border border-white bg-white/60 p-5 shadow-card backdrop-blur-sm ${className}`;

  return (
    <div className={folderClassName}>
      <span className="absolute -top-4 -left-px h-4 w-24 rounded-t-2xl border border-b-0 border-white bg-white/60" />
      {title && <p className="mb-4 text-lg font-medium text-ink-950">{title}</p>}
      {children}
    </div>
  );
}
