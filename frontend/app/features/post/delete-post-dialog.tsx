import { Dialog, DialogPanel, DialogTitle, Description } from '@headlessui/react';
import type { Post } from '~/api/generated';
import { Button } from '~/components/ui/button';

type DeletePostDialogProps = {
  /** Opens the dialog for this post; `undefined` closes it. */
  post: Post | undefined;
  isDeleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

export function DeletePostDialog({ post, isDeleting, onCancel, onConfirm }: DeletePostDialogProps) {
  const isOpen = post !== undefined;
  const title = post?.isRepost ? 'Delete this repost?' : 'Delete this post?';
  const deleteLabel = isDeleting ? 'Deleting…' : 'Delete';

  return (
    <Dialog open={isOpen} onClose={onCancel} className="relative z-50">
      <div className="fixed inset-0 bg-black/40" aria-hidden />
      <div className="fixed inset-0 overflow-y-auto">
        <div className="flex min-h-full items-center justify-center p-4">
          <DialogPanel className="w-full max-w-md rounded-3xl bg-white p-6 font-sans text-ink-950 shadow-xl sm:p-8">
            <DialogTitle className="text-xl font-semibold">{title}</DialogTitle>
            <Description className="mt-2 text-ink-700">
              Its comments and likes go with it. This can't be undone.
            </Description>
            <div className="mt-6 flex justify-end gap-3">
              <Button variant="secondary" onClick={onCancel} disabled={isDeleting}>
                Cancel
              </Button>
              <Button variant="danger" onClick={onConfirm} disabled={isDeleting}>
                {deleteLabel}
              </Button>
            </div>
          </DialogPanel>
        </div>
      </div>
    </Dialog>
  );
}
