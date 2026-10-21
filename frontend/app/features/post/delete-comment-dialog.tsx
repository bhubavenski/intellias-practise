import { DeleteDialog } from '~/components/ui/delete-dialog';

type DeleteCommentDialogProps = {
  isOpen: boolean;
  isDeleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

export function DeleteCommentDialog({
  isOpen,
  isDeleting,
  onCancel,
  onConfirm,
}: DeleteCommentDialogProps) {
  return (
    <DeleteDialog
      isOpen={isOpen}
      title="Delete this comment?"
      description="Its replies and likes go with it. This can't be undone."
      isDeleting={isDeleting}
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
}
