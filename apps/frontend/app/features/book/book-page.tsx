import { useState } from 'react';
import type { BookDetails as BookWithReviews, BookReviewDraft } from '~/api/generated';
import { BookActions } from './book-actions';
import { BookCover } from './book-cover';
import { BookDetails } from './book-details';
import { BookIntro } from './book-intro';
import { BookReviews } from './book-reviews';
import { ReviewDialog } from './review-dialog';
import type { ReviewList } from './book-page.hook';

type BookPageProps = {
  book: BookWithReviews;
  reviewList: ReviewList;
  isSavingReview: boolean;
  onSaveReview: (draft: BookReviewDraft) => Promise<boolean>;
  onDeleteReview: () => Promise<boolean>;
};

/**
 * On a wide screen the cover hangs from the backdrop into the panel below it, so the hero and the
 * panel's first row share one grid.
 */
export function BookPage({
  book,
  reviewList,
  isSavingReview,
  onSaveReview,
  onDeleteReview,
}: BookPageProps) {
  const [isReviewDialogOpen, setIsReviewDialogOpen] = useState(false);
  const { openLibraryKey, title, authorNames, firstPublishYear, coverUrl, area, tags } = book;
  const { ratingSummary, myReview } = book;
  const hasReview = myReview !== null;

  return (
    <div className="bg-book-backdrop pb-16 font-book text-book-ink lg:pb-28">
      <div className={HERO_GRID}>
        <div className="mx-auto w-48 sm:w-60 lg:relative lg:z-10 lg:mx-0 lg:-mb-38 lg:w-auto">
          <BookCover title={title} coverUrl={coverUrl} />
        </div>
        <div className="lg:pt-6">
          <BookIntro title={title} authorNames={authorNames} overall={ratingSummary.overall} />
        </div>
      </div>
      <div className="bg-book-panel lg:mx-14 xl:mx-28">
        <div className={HERO_GRID_PANEL}>
          <div className="border-b border-book-line pb-12 lg:col-start-2 lg:pb-14">
            <BookActions
              openLibraryKey={openLibraryKey}
              hasReview={hasReview}
              onLeaveReview={openReviewDialog}
            />
          </div>
        </div>
        <div className="mx-auto grid max-w-6xl gap-14 px-4 pt-12 pb-16 sm:px-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-x-36 lg:pt-24">
          <BookReviews summary={ratingSummary} reviewList={reviewList} />
          <div className="order-first lg:order-none">
            <BookDetails
              area={area}
              tags={tags}
              firstPublishYear={firstPublishYear}
              authorNames={authorNames}
            />
          </div>
        </div>
      </div>
      <ReviewDialog
        isOpen={isReviewDialogOpen}
        bookTitle={title}
        savedReview={myReview}
        isSaving={isSavingReview}
        onClose={closeReviewDialog}
        onSave={onSaveReview}
        onDelete={onDeleteReview}
      />
    </div>
  );

  function openReviewDialog() {
    setIsReviewDialogOpen(true);
  }

  function closeReviewDialog() {
    setIsReviewDialogOpen(false);
  }
}

const HERO_COLUMNS = 'lg:grid-cols-[22rem_minmax(0,1fr)] lg:gap-x-24 lg:pl-24';

const HERO_GRID = `mx-auto grid max-w-6xl gap-10 px-4 pt-10 pb-12 sm:px-8 lg:pt-20 lg:pb-14 ${HERO_COLUMNS}`;

const HERO_GRID_PANEL = `mx-auto grid max-w-6xl px-4 pt-12 sm:px-8 lg:pt-14 ${HERO_COLUMNS}`;
