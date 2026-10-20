import type { ChangeEvent, FormEvent } from 'react';
import { REVIEW_SCALES } from './review-scales';
import { ScaleField } from './scale-field';
import { useReviewForm } from './review-form.hook';

type ReviewFormProps = { onCancel: () => void; onSubmit: () => void };

export function ReviewForm({ onCancel, onSubmit }: ReviewFormProps) {
  const { scores, text, canSubmit, setScore, setText } = useReviewForm();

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
      <div className="flex justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="h-12 cursor-pointer rounded-full px-6 font-medium hover:bg-book-circle"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={!canSubmit}
          className="h-12 cursor-pointer rounded-full bg-book-ink px-7 font-medium text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-40"
        >
          Submit
        </button>
      </div>
    </form>
  );

  function changeText(event: ChangeEvent<HTMLTextAreaElement>) {
    setText(event.target.value);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }
}
