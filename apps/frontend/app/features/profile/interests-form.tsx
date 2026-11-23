import type { Tag } from '~/api/generated';
import { Button } from '~/components/ui/button';
import { ErrorAlert } from '~/components/ui/error-alert';
import { InterestsField } from './interests-field';
import { useInterestsForm } from './interests-form.hook';

export function InterestsForm({ saved, onSaved, onCancel }: InterestsFormProps) {
  const { names, setNames, interestsError, rootError, isSubmitting, onSubmit } = useInterestsForm(
    saved,
    onSaved
  );
  const saveLabel = isSubmitting ? 'Saving…' : 'Save';

  return (
    <form className="flex flex-col gap-5" onSubmit={onSubmit} noValidate>
      <InterestsField names={names} onChange={setNames} error={interestsError} />

      {rootError && <ErrorAlert>{rootError}</ErrorAlert>}

      <div className="flex gap-3">
        <Button type="submit" disabled={isSubmitting}>
          {saveLabel}
        </Button>
        <Button variant="secondary" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

type InterestsFormProps = {
  saved: Tag[];
  /** Gets the interests as the API stored them. */
  onSaved: (interests: Tag[]) => void;
  onCancel: () => void;
};
