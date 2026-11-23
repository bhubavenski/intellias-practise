import { Field, Label, Switch } from '@headlessui/react';
import { ArrowPathIcon } from '@heroicons/react/24/outline';
import { useRef, useState } from 'react';
import type { Visibility } from '~/api/generated';
import { useNotificationsAbove } from '~/components/notify';
import { Button } from '~/components/ui/button';
import { VisibilitySelect } from './visibility-select';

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
  isEditing,
  isPublishing,
  onPublish,
}: EditorStatusBarProps) {
  const [isConfirmingDiscard, setIsConfirmingDiscard] = useState(false);
  const bar = useRef<HTMLElement>(null);
  useNotificationsAbove(bar);
  const words = `${NUMBER_FORMAT.format(wordCount)} ${wordCount === 1 ? 'Word' : 'Words'}`;
  const characters = `${NUMBER_FORMAT.format(bodyLength)} / ${NUMBER_FORMAT.format(maxBodyLength)}`;
  const isOverLimit = bodyLength > maxBodyLength;
  const charactersClassName = isOverLimit ? 'text-red-600' : 'text-ink-400';
  const previewLabel = isPreviewing ? 'Edit' : 'Preview';
  const publishLabel = publishButtonLabel();
  const draftName = isEditing ? 'changes' : 'draft';
  const savedText = isEditing ? 'Changes kept' : 'Draft saved';
  const hasDraft = draftStatus !== 'empty';

  return (
    <footer
      ref={bar}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 font-sans backdrop-blur"
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-sm text-ink-700 sm:px-6">
        <Field className={`hidden sm:flex ${PILL}`}>
          <Label className="cursor-pointer">Focus mode</Label>
          <Switch checked={isFocusMode} onChange={onFocusModeChange} className={SWITCH}>
            <span className={SWITCH_KNOB} />
          </Switch>
        </Field>
        <span>{words}</span>
        {draftStatus === 'saved' && <span className="text-ink-400">{savedText}</span>}
        {draftStatus === 'not-saved' && (
          <span className="text-red-600">This browser can't keep the {draftName}</span>
        )}
        {draftStatus === 'cover-not-saved' && (
          <span className="text-red-600">This browser can't keep the cover</span>
        )}
        {hasDraft &&
          (isConfirmingDiscard ? (
            <span className="flex items-center gap-2">
              Discard the {draftName}?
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
              Discard {draftName}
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
          <VisibilitySelect visibility={visibility} onChange={onVisibilityChange} />
          <Button variant="secondary" onClick={togglePreview}>
            {previewLabel}
          </Button>
          <Button onClick={onPublish} disabled={isPublishing}>
            {isPublishing && <ArrowPathIcon aria-hidden className="size-4 animate-spin" />}
            {publishLabel}
          </Button>
        </div>
      </div>
    </footer>
  );

  function publishButtonLabel() {
    if (isEditing) return isPublishing ? 'Saving…' : 'Save';
    return isPublishing ? 'Publishing…' : 'Publish';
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

export type DraftStatus = 'empty' | 'saved' | 'not-saved' | 'cover-not-saved';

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
  /** Saves a post that's already published, and discards the changes instead of a draft. */
  isEditing: boolean;
  isPublishing: boolean;
  onPublish: () => void;
};
