import { useRef, type KeyboardEvent } from 'react';

export const tabId = (id: string) => `${id}-tab`;
export const tabPanelId = (id: string) => `${id}-panel`;

const VARIANTS = {
  segmented: {
    list: 'grid auto-cols-fr grid-flow-col gap-1 rounded-xl border border-line bg-canvas p-1',
    tab: 'h-9 rounded-lg px-4 text-sm font-medium',
    active: 'bg-white text-ink-950 shadow-soft ring-1 ring-black/5',
    inactive: 'text-ink-400 hover:text-ink-950',
  },
  underline: {
    // The gray line is a background rather than a border, so that the active tab's line covers it.
    // The tabs grow with the nearest @container, not with the window; without one they stay small.
    list: 'flex overflow-x-auto bg-linear-to-r from-profile-tab-line to-profile-tab-line bg-size-[100%_1.5px] bg-bottom bg-no-repeat',
    tab: 'relative px-3 pt-2 pb-2.5 text-sm leading-6 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full focus-visible:-outline-offset-2 @xl:text-base @4xl:px-5',
    active: 'font-medium text-black after:bg-black',
    inactive: 'text-neutral-600 hover:text-black',
  },
};

/**
 * A tab list: segmented, on a gray track with the active tab white, or underlined, on a gray line
 * with the active tab's line black. An underlined list scrolls sideways when its tabs don't fit;
 * its `className` places the tabs along the line, e.g. `justify-between` to spread them. The panel is rendered by the caller, with `id={tabPanelId(value)}` and
 * `aria-labelledby={tabId(value)}`. The arrow keys, Home and End move between the tabs.
 */
export function Tabs<T extends string>({
  label,
  items,
  value,
  onChange,
  variant = 'segmented',
  className = '',
}: TabsProps<T>) {
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const styles = VARIANTS[variant];
  const listClassName = `${styles.list} ${className}`;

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
    <div role="tablist" aria-label={label} className={listClassName}>
      {items.map((item, index) => {
        const isActive = item.id === value;
        const state = isActive ? styles.active : styles.inactive;
        const tabClassName = `cursor-pointer whitespace-nowrap transition focus-visible:outline-2 focus-visible:outline-gold-500 ${styles.tab} ${state}`;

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
            className={tabClassName}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

export type TabItem<T extends string> = { id: T; label: string };

type TabsProps<T extends string> = {
  label: string;
  items: TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  variant?: 'segmented' | 'underline';
  className?: string;
};
