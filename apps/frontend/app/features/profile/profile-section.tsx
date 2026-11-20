import { useId, type ReactNode } from 'react';
import { Button } from '~/components/ui/button';
import { Folder } from '~/components/ui/folder';

/** How the user edits a section of their own profile. */
export type SectionEditing<T> = {
  isEditing: boolean;
  /** Opens the form. It's missing while a section is edited, as one form is open at a time. */
  start?: () => void;
  cancel: () => void;
  /** Gets the section as the API stored it, and closes the form. */
  onSaved: (saved: T) => void;
};

type ProfileSectionProps = {
  title: string;
  onEdit?: () => void;
  children: ReactNode;
};

export function ProfileSection({ title, onEdit, children }: ProfileSectionProps) {
  const headingId = useId();
  const editLabel = `Edit ${title}`;

  return (
    <section aria-labelledby={headingId}>
      <Folder>
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 id={headingId} className="text-lg font-medium text-ink-950">
            {title}
          </h2>
          {onEdit && (
            <Button variant="secondary" onClick={onEdit} aria-label={editLabel}>
              Edit
            </Button>
          )}
        </div>
        {children}
      </Folder>
    </section>
  );
}
