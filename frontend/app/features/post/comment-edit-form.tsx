import { useState, type SubmitEvent } from 'react';
import type { Comment } from '~/api/generated';
import { Button } from '~/components/ui/button';
import { useEditComment } from './comment-mutations.hook';

type CommentEditFormProps = { comment: Comment; onDone: () => void };

export function CommentEditForm({ comment, onDone }: CommentEditFormProps) {
  const [text, setText] = useState(comment.text);
  const { editComment, isSaving } = useEditComment(comment);
  const canSave = text.trim() !== '' && text.trim() !== comment.text && !isSaving;
  const saveLabel = isSaving ? 'Saving…' : 'Save';

  return (
    <form onSubmit={submit} className="mt-2 flex flex-col gap-3">
      <textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        aria-label="Edit your comment"
        rows={3}
        maxLength={2000}
        autoFocus
        className="block w-full resize-none rounded-3xl border border-comment-box-line bg-comment-box px-5 py-4 text-base text-ink-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-comment-accent"
      />
      <div className="flex justify-end gap-3">
        <Button variant="secondary" onClick={onDone} disabled={isSaving}>
          Cancel
        </Button>
        <Button type="submit" disabled={!canSave}>
          {saveLabel}
        </Button>
      </div>
    </form>
  );

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSave) return;

    editComment(text, onDone);
  }
}
