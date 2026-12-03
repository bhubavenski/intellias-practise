import { useRef, type ChangeEvent, type ReactNode } from 'react';

/** The types the API takes; the file picker offers only these. */
const ACCEPTED_TYPES = 'image/jpeg,image/png,image/webp';

/** Asks the user for an image file, through a control of the caller's own. */
export function ImagePicker({ label, onPick, children }: ImagePickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <>
      {children(openPicker)}
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_TYPES}
        aria-label={label}
        className="hidden"
        onChange={pickFile}
      />
    </>
  );

  function openPicker() {
    inputRef.current?.click();
  }

  function pickFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Cleared, so that picking the same file again is a change too.
    event.target.value = '';
    if (file) onPick(file);
  }
}

type ImagePickerProps = {
  /** Names the file input, which is hidden. */
  label: string;
  onPick: (file: File) => void;
  /** The control that opens the file picker, by calling `openPicker`. */
  children: (openPicker: () => void) => ReactNode;
};
