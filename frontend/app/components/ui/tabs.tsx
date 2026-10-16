import { useRef, type KeyboardEvent } from 'react';

export type TabItem<T extends string> = { id: T; label: string };

export const tabId = (id: string) => `${id}-tab`;
export const tabPanelId = (id: string) => `${id}-panel`;

type TabsProps<T extends string> = {
  label: string;
  items: TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
};

/**
 * A segmented tab list. The panel is rendered by the caller, with `id={tabPanelId(value)}` and
 * `aria-labelledby={tabId(value)}`. The arrow keys, Home and End move between the tabs.
 */
export function Tabs<T extends string>({ label, items, value, onChange, className = '' }: TabsProps<T>) {
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  function select(index: number) {
    const wrapped = (index + items.length) % items.length;
    onChange(items[wrapped].id);
    tabRefs.current[wrapped]?.focus();
  }

  function onKeyDown(event: KeyboardEvent, index: number) {
    const moves: Record<string, number> = {
      ArrowLeft: index - 1,
      ArrowRight: index + 1,
      Home: 0,
      End: items.length - 1,
    };
    if (!(event.key in moves)) return;

    event.preventDefault();
    select(moves[event.key]);
  }

  return (
    <div
      role="tablist"
      aria-label={label}
      className={`grid auto-cols-fr grid-flow-col gap-1 rounded-xl border border-line bg-canvas p-1 ${className}`}
    >
      {items.map((item, index) => {
        const isActive = item.id === value;
        const state = isActive
          ? 'bg-white text-ink-950 shadow-soft ring-1 ring-black/5'
          : 'text-ink-400 hover:text-ink-950';

        return (
          <button
            key={item.id}
            ref={(element) => {
              tabRefs.current[index] = element;
            }}
            type="button"
            role="tab"
            id={tabId(item.id)}
            aria-selected={isActive}
            aria-controls={tabPanelId(item.id)}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onChange(item.id)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={`h-9 cursor-pointer rounded-lg px-4 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-gold-500 ${state}`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
