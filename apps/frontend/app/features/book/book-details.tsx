import type { BookArea, Tag } from '~/api/generated';
import { BOOK_AREA_NAMES } from './book-area-names';

export function BookDetails({ area, tags, firstPublishYear, authorNames }: BookDetailsProps) {
  const areaName = BOOK_AREA_NAMES[area];
  const authorsTerm = authorNames.length === 1 ? 'Author' : 'Authors';
  const hasTags = tags.length > 0;

  return (
    <dl className="grid gap-12">
      <div>
        <dt className={TERM_CLASS_NAME}>Area</dt>
        <dd className={DESCRIPTION_CLASS_NAME}>{areaName}</dd>
      </div>
      {hasTags && (
        <div>
          <dt className={TERM_CLASS_NAME}>Tags</dt>
          <dd className="mt-5">
            <ul className="flex flex-wrap gap-2">
              {tags.map((tag) => (
                <li key={tag.id} className="rounded-full bg-book-circle px-3.5 py-1.5 text-sm">
                  {tag.name}
                </li>
              ))}
            </ul>
          </dd>
        </div>
      )}
      {firstPublishYear !== null && (
        <div>
          <dt className={TERM_CLASS_NAME}>First published</dt>
          <dd className={DESCRIPTION_CLASS_NAME}>{firstPublishYear}</dd>
        </div>
      )}
      <div>
        <dt className={TERM_CLASS_NAME}>{authorsTerm}</dt>
        {authorNames.map((name) => (
          <dd key={name} className={DESCRIPTION_CLASS_NAME}>
            {name}
          </dd>
        ))}
      </div>
    </dl>
  );
}

const TERM_CLASS_NAME = 'text-xl font-semibold';

const DESCRIPTION_CLASS_NAME = 'mt-5 leading-relaxed';

type BookDetailsProps = {
  area: BookArea;
  tags: Tag[];
  firstPublishYear: number | null;
  authorNames: string[];
};
