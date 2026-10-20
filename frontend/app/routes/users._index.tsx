import { Navigate } from 'react-router';
import { Navbar } from '~/components/navbar';
import { useSignedOutRedirect } from '~/features/auth/auth.hook';
import { ReaderListPage } from '~/features/readers/reader-list-page';
import { useReaderList } from '~/features/readers/readers.hook';
import type { Route } from './+types/users._index';

export const meta: Route.MetaFunction = () => [{ title: 'Readers · Library Community' }];

export default function UsersRoute() {
  const signedOutRedirect = useSignedOutRedirect();
  const list = useReaderList();

  if (signedOutRedirect) return <Navigate to={signedOutRedirect} replace />;

  return (
    <div className="min-h-screen bg-white font-sans text-neutral-950">
      <Navbar />
      <main>
        <ReaderListPage list={list} />
      </main>
    </div>
  );
}
