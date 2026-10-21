import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react';
import { XMarkIcon } from '@heroicons/react/24/outline';
import { FollowingList } from './following-list';

type FollowingDialogProps = {
  isOpen: boolean;
  onClose: () => void;
  onFollowedChange: (isFollowed: boolean) => void;
};

/** The list loads every time the dialog opens, without the users unfollowed the last time. */
export function FollowingDialog({ isOpen, onClose, onFollowedChange }: FollowingDialogProps) {
  return (
    <Dialog open={isOpen} onClose={onClose} className="relative z-50">
      <div className="fixed inset-0 bg-black/40" aria-hidden />
      <div className="fixed inset-0 overflow-y-auto">
        <div className="flex min-h-full items-center justify-center p-4">
          <DialogPanel className="flex max-h-[80vh] w-full max-w-md flex-col rounded-3xl bg-white p-6 font-sans shadow-xl">
            <div className="flex items-center justify-between">
              <DialogTitle className="text-xl font-semibold text-black">Following</DialogTitle>
              <button
                type="button"
                aria-label="Close"
                onClick={onClose}
                className="cursor-pointer rounded-full p-1 text-neutral-500 hover:text-black focus-visible:outline-2 focus-visible:outline-black"
              >
                <XMarkIcon aria-hidden className="size-6" />
              </button>
            </div>
            <FollowingList onFollowedChange={onFollowedChange} />
          </DialogPanel>
        </div>
      </div>
    </Dialog>
  );
}
