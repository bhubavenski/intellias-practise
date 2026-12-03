import { Field, Label, Listbox, ListboxButton, ListboxOption, ListboxOptions } from '@headlessui/react';
import { CheckIcon, ChevronUpDownIcon } from '@heroicons/react/24/outline';
import type { Visibility } from '~/api/generated';
import { VISIBILITY_OPTIONS, visibilityOption } from '~/features/post/visibility-options';

/** Who will see the post. It opens upwards, since it sits in the bar at the bottom of the page. */
export function VisibilitySelect({ visibility, onChange }: VisibilitySelectProps) {
  const { label, Icon } = visibilityOption(visibility);

  return (
    <Field className="flex items-center gap-2">
      <Label className="text-ink-400">Who sees it</Label>
      <Listbox value={visibility} onChange={onChange}>
        <ListboxButton className="flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-white px-3 font-medium text-ink-950 shadow-soft ring-1 ring-line focus-visible:outline-2 focus-visible:outline-editor-accent">
          <Icon aria-hidden className="size-4" />
          {label}
          <ChevronUpDownIcon aria-hidden className="size-4 text-ink-400" />
        </ListboxButton>
        <ListboxOptions
          anchor="top end"
          className="z-50 w-44 rounded-xl bg-white py-1 shadow-lg ring-1 ring-line [--anchor-gap:0.5rem] focus:outline-none"
        >
          {VISIBILITY_OPTIONS.map((option) => (
            <ListboxOption
              key={option.value}
              value={option.value}
              className="group flex cursor-pointer items-center gap-2 px-3 py-2 text-ink-950 data-focus:bg-neutral-100"
            >
              <option.Icon aria-hidden className="size-4" />
              <span className="flex-1">{option.label}</span>
              <CheckIcon aria-hidden className="invisible size-4 group-data-selected:visible" />
            </ListboxOption>
          ))}
        </ListboxOptions>
      </Listbox>
    </Field>
  );
}

type VisibilitySelectProps = {
  visibility: Visibility;
  onChange: (visibility: Visibility) => void;
};
