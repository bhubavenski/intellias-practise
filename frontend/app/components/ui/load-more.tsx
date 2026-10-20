import { useEffect, useRef } from 'react';
import { Spinner } from './spinner';

type LoadMoreProps = {
  label: string;
  loadingLabel: string;
  isLoading: boolean;
  onLoadMore: () => void;
};

/**
 * Loads the next page once it scrolls into view, as a feed does; its button does the same for a
 * keyboard, or where the browser can't tell what's in view.
 */
export function LoadMore({ label, loadingLabel, isLoading, onLoadMore }: LoadMoreProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);

  // The button is gone while a page loads, and watched again once it's back.
  useEffect(loadWhenInView, [isLoading, onLoadMore]);

  return (
    <div className="flex justify-center py-8">
      {isLoading ? (
        <Spinner className="text-sm text-neutral-500">{loadingLabel}</Spinner>
      ) : (
        <button
          ref={buttonRef}
          type="button"
          onClick={onLoadMore}
          className="h-10 cursor-pointer rounded-full border border-neutral-300 px-5 text-sm text-neutral-900 transition hover:border-neutral-900"
        >
          {label}
        </button>
      )}
    </div>
  );

  function loadWhenInView() {
    const button = buttonRef.current;
    if (button === null || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) onLoadMore();
    });
    observer.observe(button);
    return () => observer.disconnect();
  }
}
