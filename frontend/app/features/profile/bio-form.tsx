import { Button } from '~/components/ui/button';
import { fieldStyles } from '~/components/ui/field-styles';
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
  const error = errors.bio?.message;
  const styles = fieldStyles(error);
  const counter = `${length} / ${MAX_BIO_LENGTH}`;
  const saveLabel = isSubmitting ? 'Saving…' : 'Save';

  return (
    <form className="flex flex-col gap-2" onSubmit={onSubmit} noValidate>
      <label className="flex flex-col gap-2">
        <span className={styles.label}>Bio</span>
        <span className={styles.box}>
          <textarea
            rows={5}
            maxLength={MAX_BIO_LENGTH}
            placeholder="What you read, and what you read it for"
            aria-invalid={error ? true : undefined}
            className="block w-full resize-y rounded-xl bg-transparent px-4 py-3 text-base leading-7 text-ink-950 outline-none placeholder:text-ink-400"
            {...register('bio')}
          />
        </span>
      </label>
      <div className="flex items-start justify-between gap-4">
        <p className={styles.message}>{error ?? 'Leave it empty to remove the bio.'}</p>
        <p className="shrink-0 text-xs text-ink-400">{counter}</p>
      </div>
      <div className="mt-2 flex gap-3">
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
