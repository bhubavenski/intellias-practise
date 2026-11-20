import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react';
import { InformationCircleIcon } from '@heroicons/react/24/outline';
import { useState, type PointerEvent } from 'react';
import type { ScaleLevel } from './review-scales';

type ScaleLevelsInfoProps = {
  scaleName: string;
  levels: readonly ScaleLevel[];
  currentLevel: ScaleLevel;
};

/**
 * An info button that shows what each level of a scale means, marking the current one. A mouse
 * opens it by hovering; a click or a tap keeps it open until the next click outside it.
 */
export function ScaleLevelsInfo({ scaleName, levels, currentLevel }: ScaleLevelsInfoProps) {
  const [isHovered, setIsHovered] = useState(false);
  const buttonLabel = `What the ${scaleName} levels mean`;
  const heading = `${scaleName} levels`;
  const items = levels.map((level) => ({ ...level, isCurrent: level === currentLevel }));

  return (
    <Popover className="inline-flex">
      {({ open }) => (
        <>
          <PopoverButton
            aria-label={buttonLabel}
            onPointerEnter={showOnMouseHover}
            onPointerLeave={hideOnMouseLeave}
            className="grid size-6 cursor-pointer place-items-center rounded-full text-book-muted hover:text-book-ink focus-visible:outline-2 focus-visible:outline-book-ink"
          >
            <InformationCircleIcon aria-hidden className="size-5" />
          </PopoverButton>
          {(open || isHovered) && (
            <PopoverPanel
              static
              anchor="top"
              className="z-60 w-80 rounded-2xl border border-book-line bg-white p-3 text-sm leading-snug text-book-ink shadow-lg [--anchor-gap:0.5rem] [--anchor-padding:1rem]"
            >
              <p className="px-2 font-semibold">{heading}</p>
              <ol className="mt-1.5 grid gap-0.5">
                {items.map((item) => (
                  <li
                    key={item.name}
                    aria-current={item.isCurrent}
                    className="rounded-lg px-2 py-1 aria-[current=true]:bg-book-circle"
                  >
                    <span className="font-semibold">{item.name}</span>
                    <span className="block text-book-muted">{item.description}</span>
                  </li>
                ))}
              </ol>
            </PopoverPanel>
          )}
        </>
      )}
    </Popover>
  );

  function showOnMouseHover(event: PointerEvent) {
    if (event.pointerType === 'mouse') setIsHovered(true);
  }

  function hideOnMouseLeave(event: PointerEvent) {
    if (event.pointerType === 'mouse') setIsHovered(false);
  }
}
