import { Navigate } from 'react-router';
import { Navbar } from '~/components/navbar';
import { useSignedOutRedirect } from '~/features/auth/auth.hook';
import { FeedPage } from '~/features/feed/feed-page';
import { useFeed } from '~/features/feed/feed.hook';
import type { Route } from './+types/feed';

export const meta: Route.MetaFunction = () => [{ title: 'Feed · Library Community' }];

export default function FeedRoute() {
  const signedOutRedirect = useSignedOutRedirect();
  const feed = useFeed();

  if (signedOutRedirect) return <Navigate to={signedOutRedirect} replace />;

  return (
    <div className="min-h-screen bg-white font-sans text-neutral-950">
      <Navbar />
      <main>
        <FeedPage feed={feed} />
      </main>
    </div>
  );
}
