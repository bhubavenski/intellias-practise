import type { ChangeEvent } from 'react';
import type { BookArea } from '~/api/generated';
import { PillSelect } from '~/components/ui/pill-select';
import { BOOK_AREA_NAMES } from '~/features/book/book-area-names';

type BookAreaSelectProps = {
  area: BookArea | undefined;
  onChange: (area: BookArea | undefined) => void;
};

export function BookAreaSelect({ area, onChange }: BookAreaSelectProps) {
  const value = area ?? '';
  const options = Object.entries(BOOK_AREA_NAMES).map(([value, label]) => ({ value, label }));

  return (
    <PillSelect label="Area" value={value} onChange={chooseArea}>
      <option value="">Any area</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </PillSelect>
  );

  function chooseArea(event: ChangeEvent<HTMLSelectElement>) {
    const chosen = event.target.value;
    onChange(chosen === '' ? undefined : (chosen as BookArea));
  }
}
