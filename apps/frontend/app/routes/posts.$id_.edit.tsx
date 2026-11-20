import { Navigate, useParams } from 'react-router';
import { Navbar } from '~/components/navbar';
import { ErrorAlert } from '~/components/ui/error-alert';
import { useSignedOutRedirect } from '~/features/auth/auth.hook';
import { useAuth } from '~/features/auth/auth-provider';
import { postIdFromPath, useLoadedPost } from '~/features/post/post.hook';
import { PostEditor } from '~/features/post-editor/post-editor';
import type { Route } from './+types/posts.$id_.edit';

export const meta: Route.MetaFunction = () => [{ title: 'Edit post · Library Community' }];

export const links: Route.LinksFunction = () => [
  {
    rel: 'stylesheet',
    href: 'https://fonts.googleapis.com/css2?family=Gantari:wght@400..700&family=Newsreader:ital,opsz,wght@0,6..72,400..600;1,6..72,400..600&display=swap',
  },
];

export default function EditPostPage() {
  const { id } = useParams();
  const { status, user } = useAuth();
  const signedOutRedirect = useSignedOutRedirect();
  const postId = postIdFromPath(id);
  const isSignedIn = status === 'signed-in';
  const { postState } = useLoadedPost(isSignedIn ? postId : undefined);
  const post = postState.status === 'loaded' ? postState.post : undefined;
  // Only the author edits a post; a repost has nothing of its own to edit.
  const editablePost = post && post.author.id === user?.id && !post.isRepost ? post : undefined;
  const isNotEditable =
    postId === undefined || postState.status === 'not-found' || (post && !editablePost);
  const errorMessage = postState.status === 'failed' ? postState.message : undefined;

  if (signedOutRedirect) return <Navigate to={signedOutRedirect} replace />;

  return (
    <div className="min-h-screen bg-white text-ink-950">
      <Navbar />
      {user && editablePost && (
        <PostEditor key={editablePost.id} author={user} editedPost={editablePost} />
      )}
      {isNotEditable && (
        <p className="px-4 py-24 text-center text-lg text-ink-700">
          This post doesn't exist, or you can't edit it.
        </p>
      )}
      {errorMessage && (
        <div className="mx-auto max-w-md px-4 py-24">
          <ErrorAlert>{errorMessage}</ErrorAlert>
        </div>
      )}
    </div>
  );
}
