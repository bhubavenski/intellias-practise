/** The look of a filter bar's pill that is typed in, and of the list of options it opens. */
export const FILTER_PILL_STYLES = {
  icon: 'pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-neutral-500',
  input:
    'h-9 w-40 rounded-full border border-neutral-300 bg-white pr-3 pl-8 text-sm text-neutral-900 outline-none placeholder:text-neutral-500 focus:border-neutral-900',
  options:
    'absolute top-full left-0 z-20 mt-2 max-h-80 w-80 overflow-auto rounded-xl border border-neutral-200 bg-white p-1 shadow-card',
  option:
    'cursor-pointer rounded-lg px-3 py-2 text-sm text-neutral-900 data-focus:bg-neutral-100',
};
