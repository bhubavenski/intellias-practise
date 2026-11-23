import { CloudArrowUpIcon } from '@heroicons/react/24/outline';
import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { COVER_TYPES } from './cover-file';

/** A file chosen with "Browse File" or dropped on the zone; once there's one, the cover itself. */
export function CoverDropZone({ coverUrl, onChoose, onRemove, error }: CoverDropZoneProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [isDraggedOver, setIsDraggedOver] = useState(false);
  const zoneClassName = isDraggedOver
    ? 'border-editor-accent bg-editor-active'
    : 'border-neutral-300 bg-white';
  const accept = COVER_TYPES.join(',');

  return (
    <div>
      <input
        ref={fileInput}
        type="file"
        accept={accept}
        aria-label="Cover image"
        onChange={chooseFromPicker}
        className="hidden"
      />
      {coverUrl ? (
        <div className="relative overflow-hidden rounded-3xl">
          <img src={coverUrl} alt="The cover" className="aspect-[2/1] w-full object-cover" />
          <div className="absolute top-4 right-4 flex gap-2">
            <button
              type="button"
              onClick={openPicker}
              className="cursor-pointer rounded-xl bg-white/90 px-4 py-2 text-sm font-medium text-ink-950 shadow-soft backdrop-blur hover:bg-white"
            >
              Replace
            </button>
            <button
              type="button"
              onClick={onRemove}
              className="cursor-pointer rounded-xl bg-white/90 px-4 py-2 text-sm font-medium text-ink-950 shadow-soft backdrop-blur hover:bg-white"
            >
              Remove
            </button>
          </div>
        </div>
      ) : (
        <div
          onDragOver={showDropTarget}
          onDragLeave={hideDropTarget}
          onDrop={chooseDropped}
          className={`flex flex-col items-center rounded-3xl border-2 border-dashed px-6 py-12 text-center transition ${zoneClassName}`}
        >
          <CloudArrowUpIcon className="size-8 text-ink-700" />
          <p className="mt-6 text-lg text-ink-950">Choose a file or drag & drop it here</p>
          <p className="mt-2 text-base text-ink-400">JPEG, PNG or WebP, up to 5 MB</p>
          <button
            type="button"
            onClick={openPicker}
            className="mt-6 cursor-pointer rounded-xl border border-neutral-300 bg-white px-6 py-2.5 text-base text-ink-700 transition hover:border-neutral-400"
          >
            Browse File
          </button>
        </div>
      )}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );

  function openPicker() {
    fileInput.current?.click();
  }

  function chooseFromPicker(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) onChoose(file);
    // The same file chosen again after it was removed still fires a change.
    event.target.value = '';
  }

  function showDropTarget(event: DragEvent) {
    event.preventDefault();
    setIsDraggedOver(true);
  }

  function hideDropTarget() {
    setIsDraggedOver(false);
  }

  function chooseDropped(event: DragEvent) {
    event.preventDefault();
    setIsDraggedOver(false);
    const file = event.dataTransfer.files[0];
    if (file) onChoose(file);
  }
}

type CoverDropZoneProps = {
  /** The chosen file's address on the page, to show it. */
  coverUrl?: string;
  onChoose: (file: File) => void;
  onRemove: () => void;
  error?: string;
};
