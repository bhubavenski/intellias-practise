import { Navigate } from 'react-router';
import { Navbar } from '~/components/navbar';
import { useSignedOutRedirect } from '~/features/auth/auth.hook';
import { LibraryPage } from '~/features/library/library-page';
import { useDiscover } from '~/features/library/library.hook';
import type { Route } from './+types/library';

export const meta: Route.MetaFunction = () => [{ title: 'Library · Library Community' }];

export const links: Route.LinksFunction = () => [
  {
    rel: 'stylesheet',
    href: 'https://fonts.googleapis.com/css2?family=Outfit:wght@600..700&family=Quicksand:wght@400..700&display=swap',
  },
];

export default function LibraryRoute() {
  const signedOutRedirect = useSignedOutRedirect();
  const { recommendedBooks, areas, search } = useDiscover();

  if (signedOutRedirect) return <Navigate to={signedOutRedirect} replace />;

  return (
    <div className="min-h-screen bg-white">
      <Navbar />
      <main>
        <LibraryPage recommendedBooks={recommendedBooks} areas={areas} onSearch={search} />
      </main>
    </div>
  );
}
