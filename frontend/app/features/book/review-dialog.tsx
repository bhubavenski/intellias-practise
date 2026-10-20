import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react';
import { ReviewForm } from './review-form';

type ReviewDialogProps = {
  isOpen: boolean;
  bookTitle: string;
  onClose: () => void;
  onSubmit: () => void;
};

/** The form unmounts with the closed dialog, so it opens empty every time. */
export function ReviewDialog({ isOpen, bookTitle, onClose, onSubmit }: ReviewDialogProps) {
  const title = `Review ${bookTitle}`;

  return (
    <Dialog open={isOpen} onClose={onClose} className="relative z-50">
      <div className="fixed inset-0 bg-black/40" aria-hidden />
      <div className="fixed inset-0 overflow-y-auto">
        <div className="flex min-h-full items-center justify-center p-4">
          <DialogPanel className="w-full max-w-xl rounded-3xl bg-book-panel p-6 font-book text-book-ink shadow-xl sm:p-8">
            <DialogTitle className="font-book-title text-3xl">{title}</DialogTitle>
            <ReviewForm onCancel={onClose} onSubmit={onSubmit} />
          </DialogPanel>
        </div>
      </div>
    </Dialog>
  );
}
