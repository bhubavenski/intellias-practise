import { PencilSquareIcon, PlusIcon } from '@heroicons/react/24/outline';
import { useState } from 'react';
import { BioForm } from './bio-form';

export function ProfileBio({ bio, onSaved }: ProfileBioProps) {
  const [isEditing, setIsEditing] = useState(false);
  const hasBio = bio !== '';
  const isEditable = onSaved !== undefined;
  const isShowingBio = hasBio && !isEditing;
  const isOfferingToAdd = !hasBio && isEditable && !isEditing;

  if (!hasBio && !isEditable) return null;

  return (
    <div className="mt-5 max-w-2xl">
      {isEditing && <BioForm saved={bio} onSaved={showSaved} onCancel={stopEditing} />}
      {isShowingBio && (
        <div className="flex items-start gap-2">
          <p className="min-w-0 text-base leading-7 whitespace-pre-line text-neutral-900 wrap-anywhere">
            {bio}
          </p>
          {isEditable && (
            <button
              type="button"
              aria-label="Edit bio"
              onClick={startEditing}
              className="mt-0.5 shrink-0 cursor-pointer rounded-full p-1.5 text-neutral-500 hover:bg-neutral-100 hover:text-black focus-visible:outline-2 focus-visible:outline-black"
            >
              <PencilSquareIcon aria-hidden className="size-5" />
            </button>
          )}
        </div>
      )}
      {isOfferingToAdd && (
        <button
          type="button"
          onClick={startEditing}
          className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-neutral-600 hover:text-black focus-visible:rounded focus-visible:outline-2 focus-visible:outline-black"
        >
          <PlusIcon aria-hidden className="size-4" />
          Add a bio
        </button>
      )}
    </div>
  );

  function startEditing() {
    setIsEditing(true);
  }

  function stopEditing() {
    setIsEditing(false);
  }

  function showSaved(saved: string) {
    setIsEditing(false);
    onSaved?.(saved);
  }
}

type ProfileBioProps = {
  bio: string;
  /** Makes the bio editable, as on the user's own profile, and gets it as the API stored it. */
  onSaved?: (bio: string) => void;
};
