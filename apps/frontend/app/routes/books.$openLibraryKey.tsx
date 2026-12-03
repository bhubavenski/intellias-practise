import { Navigate, useParams } from 'react-router';
import { Navbar } from '~/components/navbar';
import { ErrorAlert } from '~/components/ui/error-alert';
import { useSignedOutRedirect } from '~/features/auth/auth.hook';
import { useAuth } from '~/features/auth/auth-provider';
import { BookPage } from '~/features/book/book-page';
import { useBookPage } from '~/features/book/book-page.hook';
import type { Route } from './+types/books.$openLibraryKey';

export const meta: Route.MetaFunction = () => [{ title: 'Book · Library Community' }];

export const links: Route.LinksFunction = () => [
  {
    rel: 'stylesheet',
    href: 'https://fonts.googleapis.com/css2?family=Gloock&family=Montserrat:ital,wght@0,400..700;1,400..700&display=swap',
  },
];

/** A key of another shape can't be a book's. */
const BOOK_KEY = /^OL\d+W$/;

export default function BookRoute() {
  const { openLibraryKey } = useParams();
  const { status } = useAuth();
  const signedOutRedirect = useSignedOutRedirect();
  const isBookKey = openLibraryKey !== undefined && BOOK_KEY.test(openLibraryKey);
  const validKey = isBookKey ? openLibraryKey : undefined;
  const isSignedIn = status === 'signed-in';
  const { bookState, reviews, isSavingReview, saveReview, deleteReview } = useBookPage(
    isSignedIn ? validKey : undefined
  );
  const book = bookState.status === 'loaded' ? bookState.book : undefined;
  const isNotFound = validKey === undefined || bookState.status === 'not-found';
  const isLoading = !isNotFound && bookState.status === 'loading';
  const errorMessage = bookState.status === 'failed' ? bookState.message : undefined;

  if (signedOutRedirect) return <Navigate to={signedOutRedirect} replace />;

  return (
    <div className="min-h-screen bg-book-backdrop">
      <Navbar />
      <main aria-busy={isLoading}>
        {book && (
          <BookPage
            book={book}
            reviewList={reviews}
            isSavingReview={isSavingReview}
            onSaveReview={saveReview}
            onDeleteReview={deleteReview}
          />
        )}
        {isNotFound && (
          <p className="px-4 py-24 text-center font-book text-lg text-book-muted">
            This book isn't in the catalog.
          </p>
        )}
        {errorMessage && (
          <div className="mx-auto max-w-md px-4 py-24">
            <ErrorAlert>{errorMessage}</ErrorAlert>
          </div>
        )}
      </main>
    </div>
  );
}
