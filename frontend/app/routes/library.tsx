import { Navigate } from 'react-router';
import { Navbar } from '~/components/navbar';
import { useSignedOutRedirect } from '~/features/auth/auth.hook';
import { LibraryPage } from '~/features/library/library-page';
import { SAMPLE_AREA_PREVIEWS, SAMPLE_RECOMMENDED_BOOKS } from '~/features/library/library.sample';
import type { Route } from './+types/library';

export const meta: Route.MetaFunction = () => [{ title: 'Library · Library Community' }];

export const links: Route.LinksFunction = () => [
  {
    rel: 'stylesheet',
    href: 'https://fonts.googleapis.com/css2?family=Outfit:wght@600..700&family=Quicksand:wght@400..700&display=swap',
  },
];

/** Shows sample books until the API can list the catalog. */
export default function LibraryRoute() {
  const signedOutRedirect = useSignedOutRedirect();

  if (signedOutRedirect) return <Navigate to={signedOutRedirect} replace />;

  return (
    <div className="min-h-screen bg-white">
      <Navbar />
      <main>
        <LibraryPage recommendedBooks={SAMPLE_RECOMMENDED_BOOKS} areaPreviews={SAMPLE_AREA_PREVIEWS} />
      </main>
    </div>
  );
}
