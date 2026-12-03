import type { Post } from '~/api/generated';
import { DeleteDialog } from '~/components/ui/delete-dialog';

export function DeletePostDialog({ post, isDeleting, onCancel, onConfirm }: DeletePostDialogProps) {
  const isOpen = post !== undefined;
  const title = post?.isRepost ? 'Delete this repost?' : 'Delete this post?';

  return (
    <DeleteDialog
      isOpen={isOpen}
      title={title}
      description="Its comments and likes go with it. This can't be undone."
      isDeleting={isDeleting}
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
}

type DeletePostDialogProps = {
  /** Opens the dialog for this post; `undefined` closes it. */
  post: Post | undefined;
  isDeleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};
