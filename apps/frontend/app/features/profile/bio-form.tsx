import { Button } from '~/components/ui/button';
import { TextAreaField } from '~/components/ui/text-area-field';
import { MAX_BIO_LENGTH, useBioForm } from './bio-form.hook';

type BioFormProps = {
  saved: string;
  /** Gets the bio as the API stored it. */
  onSaved: (bio: string) => void;
  onCancel: () => void;
};

export function BioForm({ saved, onSaved, onCancel }: BioFormProps) {
  const { form, length, onSubmit } = useBioForm(saved, onSaved);
  const {
    register,
    formState: { errors, isSubmitting },
  } = form;
  const counter = `${length} / ${MAX_BIO_LENGTH}`;
  const saveLabel = isSubmitting ? 'Saving…' : 'Save';

  return (
    <form className="flex flex-col gap-4" onSubmit={onSubmit} noValidate>
      <TextAreaField
        label="Bio"
        rows={5}
        maxLength={MAX_BIO_LENGTH}
        placeholder="What you read, and what you read it for"
        hint="Leave it empty to remove the bio."
        error={errors.bio?.message}
        counter={counter}
        {...register('bio')}
      />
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
