import { PaperAirplaneIcon } from '@heroicons/react/24/outline';
import { useState, type SubmitEvent } from 'react';
import { Avatar } from '~/components/avatar';
import { useAuth } from '~/features/auth/auth-provider';
import { imageUrl } from '~/features/image/image.data';
import { usePrefillForms } from '~/prefill-forms';
import { SAMPLE_COMMENT } from '~/sample-form-values';
import { useAddComment } from './comment-mutations.hook';

export function CommentComposer({
  postId,
  parentCommentId,
  label,
  placeholder,
  rows,
  onAdded,
}: CommentComposerProps) {
  const { user } = useAuth();
  const avatarUrl = user?.avatar ? imageUrl(user.avatar.id) : undefined;
  const prefillForms = usePrefillForms();
  const startingText = prefillForms ? SAMPLE_COMMENT : '';
  const [text, setText] = useState(startingText);
  const { addComment, isSending } = useAddComment(postId, parentCommentId);
  const canSend = text.trim() !== '' && !isSending;

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <div className="flex items-start gap-4">
        <Avatar url={avatarUrl} className="size-11" />
        <div className="relative min-w-0 flex-1">
          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            aria-label={label}
            placeholder={placeholder}
            rows={rows}
            maxLength={2000}
            className="block w-full resize-none rounded-3xl border border-comment-box-line bg-comment-box px-5 py-4 pr-20 text-base text-ink-950 placeholder:text-ink-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-comment-accent"
          />
          <button
            type="submit"
            disabled={!canSend}
            aria-label="Send"
            className="absolute right-4 bottom-4 grid size-11 cursor-pointer place-items-center rounded-full bg-comment-accent text-white shadow-lg shadow-comment-accent/30 transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-comment-accent disabled:cursor-not-allowed disabled:opacity-60"
          >
            <PaperAirplaneIcon aria-hidden className="size-5 -rotate-45" />
          </button>
        </div>
      </div>
    </form>
  );

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSend) return;

    addComment(text, startOverAndNotify);
  }

  function startOverAndNotify() {
    setText(startingText);
    onAdded();
  }
}

type CommentComposerProps = {
  postId: number;
  /** The comment that this one replies to, or `null` for a comment on the post. */
  parentCommentId: number | null;
  label: string;
  placeholder: string;
  rows: number;
  onAdded: () => void;
};
