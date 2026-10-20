import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react';
import type { BookReview, BookReviewDraft } from '~/api/generated';
import { ReviewForm } from './review-form';

type ReviewDialogProps = {
  isOpen: boolean;
  bookTitle: string;
  savedReview: BookReview | null;
  isSaving: boolean;
  onClose: () => void;
  onSave: (draft: BookReviewDraft) => Promise<boolean>;
  onDelete: () => Promise<boolean>;
};

/**
 * The form unmounts with the closed dialog, so it opens with the saved review, or empty, every
 * time. It closes once the review is saved or deleted, and stays open with what was filled in
 * when that fails.
 */
export function ReviewDialog({
  isOpen,
  bookTitle,
  savedReview,
  isSaving,
  onClose,
  onSave,
  onDelete,
}: ReviewDialogProps) {
  const title = savedReview ? `Edit your review of ${bookTitle}` : `Review ${bookTitle}`;

  return (
    <Dialog open={isOpen} onClose={onClose} className="relative z-50">
      <div className="fixed inset-0 bg-black/40" aria-hidden />
      <div className="fixed inset-0 overflow-y-auto">
        <div className="flex min-h-full items-center justify-center p-4">
          <DialogPanel className="w-full max-w-xl rounded-3xl bg-book-panel p-6 font-book text-book-ink shadow-xl sm:p-8">
            <DialogTitle className="font-book-title text-3xl">{title}</DialogTitle>
            <ReviewForm
              savedReview={savedReview}
              isSaving={isSaving}
              onCancel={onClose}
              onSubmit={save}
              onDelete={remove}
            />
          </DialogPanel>
        </div>
      </div>
    </Dialog>
  );

  async function save(draft: BookReviewDraft) {
    if (await onSave(draft)) onClose();
  }

  async function remove() {
    if (await onDelete()) onClose();
  }
}
