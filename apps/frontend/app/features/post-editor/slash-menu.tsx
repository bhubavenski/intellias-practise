import type { SuggestionProps } from '@tiptap/suggestion';
import { useImperativeHandle, useState, type MouseEvent, type Ref } from 'react';
import type { BlockType } from './block-types';

/** The block types for a slash command. The arrows move through them, and Enter chooses one. */
export function SlashMenu({ items, query, command, ref }: SlashMenuProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [listedQuery, setListedQuery] = useState(query);
  if (query !== listedQuery) {
    setListedQuery(query);
    setActiveIndex(0);
  }
  useImperativeHandle(ref, () => ({ onKeyDown }));
  const options = items.map((blockType, index) => ({
    blockType,
    isActive: index === activeIndex,
  }));
  const hasOptions = options.length > 0;

  return (
    hasOptions && (
      <div
        role="listbox"
        aria-label="Blocks"
        className="z-50 w-56 rounded-xl border border-line bg-white p-1 font-sans shadow-card"
      >
        {options.map(({ blockType, isActive }) => (
          <div
            key={blockType.name}
            role="option"
            aria-selected={isActive}
            onMouseDown={keepEditorFocus}
            onClick={() => command(blockType)}
            className="flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-sm text-ink-700 aria-selected:bg-editor-active aria-selected:text-editor-accent"
          >
            {blockType.name}
            <span className="text-xs text-ink-400">/{blockType.keywords[0]}</span>
          </div>
        ))}
      </div>
    )
  );

  function onKeyDown(event: KeyboardEvent) {
    if (!hasOptions) return false;

    switch (event.key) {
      case 'ArrowDown':
        setActiveIndex((activeIndex + 1) % items.length);
        return true;
      case 'ArrowUp':
        setActiveIndex((activeIndex - 1 + items.length) % items.length);
        return true;
      case 'Enter':
        command(items[activeIndex]);
        return true;
      default:
        return false;
    }
  }

  function keepEditorFocus(event: MouseEvent) {
    event.preventDefault();
  }
}

export type SlashMenuHandle = { onKeyDown: (event: KeyboardEvent) => boolean };

type SlashMenuProps = SuggestionProps<BlockType> & { ref?: Ref<SlashMenuHandle> };
