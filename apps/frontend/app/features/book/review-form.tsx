import type { ChangeEvent, FormEvent } from 'react';
import type { BookReview, BookReviewDraft } from '~/api/generated';
import { REVIEW_SCALES } from './review-scales';
import { ScaleField } from './scale-field';
import { useReviewForm } from './review-form.hook';

export function ReviewForm({
  savedReview,
  isSaving,
  onCancel,
  onSubmit,
  onDelete,
}: ReviewFormProps) {
  const { scores, text, canSubmit, setScore, setText, toDraft } = useReviewForm(savedReview);
  const hasSavedReview = savedReview !== null;
  const submitLabel = isSaving ? 'Saving…' : 'Submit';

  return (
    <form onSubmit={submit} className="mt-6 grid gap-6">
      {REVIEW_SCALES.map((scale) => (
        <ScaleField
          key={scale.key}
          scale={scale}
          value={scores[scale.key]}
          onChange={setScore}
        />
      ))}
      <label className="grid gap-2">
        <span className="font-semibold">Your review (optional)</span>
        <textarea
          value={text}
          onChange={changeText}
          rows={4}
          maxLength={2000}
          className="resize-y rounded-2xl border border-book-line bg-white px-4 py-3 leading-relaxed outline-none focus:border-book-ink"
        />
      </label>
      <div className="flex flex-wrap items-center justify-end gap-3">
        {hasSavedReview && (
          <button
            type="button"
            onClick={onDelete}
            disabled={isSaving}
            className="mr-auto h-12 cursor-pointer rounded-full px-6 font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Delete review
          </button>
        )}
        <button
          type="button"
          onClick={onCancel}
          className="h-12 cursor-pointer rounded-full px-6 font-medium hover:bg-book-circle"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={!canSubmit || isSaving}
          className="h-12 cursor-pointer rounded-full bg-book-ink px-7 font-medium text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-40"
        >
          {submitLabel}
        </button>
      </div>
    </form>
  );

  function changeText(event: ChangeEvent<HTMLTextAreaElement>) {
    setText(event.target.value);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const draft = toDraft();
    if (draft) onSubmit(draft);
  }
}

type ReviewFormProps = {
  savedReview: BookReview | null;
  isSaving: boolean;
  onCancel: () => void;
  onSubmit: (draft: BookReviewDraft) => void;
  onDelete: () => void;
};
