import { Navigate } from 'react-router';
import { Navbar } from '~/components/navbar';
import { useSignedOutRedirect } from '~/features/auth/auth.hook';
import { BookListPage } from '~/features/library/book-list-page';
import { useBookList } from '~/features/library/library.hook';
import type { Route } from './+types/books._index';

export const meta: Route.MetaFunction = () => [{ title: 'Books · Library Community' }];

export const links: Route.LinksFunction = () => [
  {
    rel: 'stylesheet',
    href: 'https://fonts.googleapis.com/css2?family=Outfit:wght@600..700&family=Quicksand:wght@400..700&display=swap',
  },
];

export default function BooksRoute() {
  const signedOutRedirect = useSignedOutRedirect();
  const list = useBookList();

  if (signedOutRedirect) return <Navigate to={signedOutRedirect} replace />;

  return (
    <div className="min-h-screen bg-white">
      <Navbar />
      <main>
        <BookListPage list={list} />
      </main>
    </div>
  );
}
