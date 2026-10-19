import { Field, Label, Switch } from '@headlessui/react';
import { useState } from 'react';
import type { Visibility } from '~/api/generated';
import { Button } from '~/components/ui/button';

export type DraftStatus = 'empty' | 'saved' | 'not-saved';

type EditorStatusBarProps = {
  isFocusMode: boolean;
  onFocusModeChange: (isFocusMode: boolean) => void;
  wordCount: number;
  draftStatus: DraftStatus;
  onDiscardDraft: () => void;
  bodyLength: number;
  maxBodyLength: number;
  bodyError?: string;
  visibility: Visibility;
  onVisibilityChange: (visibility: Visibility) => void;
  isPreviewing: boolean;
  onPreviewChange: (isPreviewing: boolean) => void;
  isPublishing: boolean;
  onPublish: () => void;
};

const NUMBER_FORMAT = new Intl.NumberFormat('en-US');

const SWITCH =
  'group relative inline-flex h-4 w-7 cursor-pointer items-center rounded-full bg-neutral-300 transition data-checked:bg-editor-accent';
const SWITCH_KNOB =
  'size-3 translate-x-0.5 rounded-full bg-white transition group-data-checked:translate-x-3.5';
const PILL = 'flex h-10 items-center gap-3 rounded-xl bg-white px-4 shadow-soft ring-1 ring-line';

export function EditorStatusBar({
  isFocusMode,
  onFocusModeChange,
  wordCount,
  draftStatus,
  onDiscardDraft,
  bodyLength,
  maxBodyLength,
  bodyError,
  visibility,
  onVisibilityChange,
  isPreviewing,
  onPreviewChange,
  isPublishing,
  onPublish,
}: EditorStatusBarProps) {
  const [isConfirmingDiscard, setIsConfirmingDiscard] = useState(false);
  const words = `${NUMBER_FORMAT.format(wordCount)} ${wordCount === 1 ? 'Word' : 'Words'}`;
  const characters = `${NUMBER_FORMAT.format(bodyLength)} / ${NUMBER_FORMAT.format(maxBodyLength)}`;
  const isOverLimit = bodyLength > maxBodyLength;
  const charactersClassName = isOverLimit ? 'text-red-600' : 'text-ink-400';
  const isPrivate = visibility === 'private';
  const previewLabel = isPreviewing ? 'Edit' : 'Preview';
  const publishLabel = isPublishing ? 'Publishing…' : 'Publish';
  const hasDraft = draftStatus !== 'empty';

  return (
    <footer className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 font-sans backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-sm text-ink-700 sm:px-6">
        <Field className={`hidden sm:flex ${PILL}`}>
          <Label className="cursor-pointer">Focus mode</Label>
          <Switch checked={isFocusMode} onChange={onFocusModeChange} className={SWITCH}>
            <span className={SWITCH_KNOB} />
          </Switch>
        </Field>
        <span>{words}</span>
        {draftStatus === 'saved' && <span className="text-ink-400">Draft saved</span>}
        {draftStatus === 'not-saved' && (
          <span className="text-red-600">This browser can't keep the draft</span>
        )}
        {hasDraft &&
          (isConfirmingDiscard ? (
            <span className="flex items-center gap-2">
              Discard the draft?
              <button
                type="button"
                onClick={discardDraft}
                className="cursor-pointer font-medium text-red-600 hover:underline"
              >
                Discard
              </button>
              <button
                type="button"
                onClick={keepDraft}
                className="cursor-pointer font-medium hover:underline"
              >
                Keep
              </button>
            </span>
          ) : (
            <button
              type="button"
              onClick={confirmDiscard}
              className="cursor-pointer text-ink-400 hover:text-ink-950 hover:underline"
            >
              Discard draft
            </button>
          ))}

        <div className="ml-auto flex flex-wrap items-center gap-3">
          <span className={charactersClassName}>
            {characters}
          </span>
          {bodyError && (
            <span id="body-error" className="text-red-600">
              {bodyError}
            </span>
          )}
          <Field className="flex items-center gap-2">
            <Switch checked={isPrivate} onChange={changeVisibility} className={SWITCH}>
              <span className={SWITCH_KNOB} />
            </Switch>
            <Label className="cursor-pointer">Only me</Label>
          </Field>
          <Button variant="secondary" onClick={togglePreview}>
            {previewLabel}
          </Button>
          <Button onClick={onPublish} disabled={isPublishing}>
            {publishLabel}
          </Button>
        </div>
      </div>
    </footer>
  );

  function changeVisibility(isOnlyMe: boolean) {
    onVisibilityChange(isOnlyMe ? 'private' : 'public');
  }

  function togglePreview() {
    onPreviewChange(!isPreviewing);
  }

  function confirmDiscard() {
    setIsConfirmingDiscard(true);
  }

  function keepDraft() {
    setIsConfirmingDiscard(false);
  }

  function discardDraft() {
    setIsConfirmingDiscard(false);
    onDiscardDraft();
  }
}
