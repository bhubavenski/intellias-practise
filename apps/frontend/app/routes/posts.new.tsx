import { Navigate } from 'react-router';
import { Navbar } from '~/components/navbar';
import { useSignedOutRedirect } from '~/features/auth/auth.hook';
import { useAuth } from '~/features/auth/auth-provider';
import { PostEditor } from '~/features/post-editor/post-editor';
import type { Route } from './+types/posts.new';

export const meta: Route.MetaFunction = () => [{ title: 'New post · Library Community' }];

export const links: Route.LinksFunction = () => [
  {
    rel: 'stylesheet',
    href: 'https://fonts.googleapis.com/css2?family=Gantari:wght@400..700&family=Newsreader:ital,opsz,wght@0,6..72,400..600;1,6..72,400..600&display=swap',
  },
];

export default function NewPostPage() {
  const { user } = useAuth();
  const signedOutRedirect = useSignedOutRedirect();

  if (signedOutRedirect) return <Navigate to={signedOutRedirect} replace />;

  return (
    <div className="min-h-screen bg-white text-ink-950">
      <Navbar />
      {user && <PostEditor key={user.id} author={user} />}
    </div>
  );
}
