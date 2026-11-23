import type { ReactNode } from 'react';

export function ToolbarButton({ label, isActive, onClick, children }: ToolbarButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={isActive}
      onClick={onClick}
      className="grid size-9 cursor-pointer place-items-center rounded-lg border border-white/40 text-white/85 transition hover:border-white hover:text-white aria-pressed:border-editor-accent aria-pressed:bg-editor-accent aria-pressed:text-white"
    >
      {children}
    </button>
  );
}

type ToolbarButtonProps = {
  label: string;
  isActive: boolean;
  onClick: () => void;
  children: ReactNode;
};
