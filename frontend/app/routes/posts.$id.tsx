import { Navigate, useParams } from 'react-router';
import { ErrorAlert } from '~/components/ui/error-alert';
import { Navbar } from '~/components/navbar';
import { useSignedOutRedirect } from '~/features/auth/auth.hook';
import { useAuth } from '~/features/auth/auth-provider';
import { DeletePostDialog } from '~/features/post/delete-post-dialog';
import { PostArticle } from '~/features/post/post-article';
import { postIdFromPath, usePostPage } from '~/features/post/post.hook';
import type { Route } from './+types/posts.$id';

export const meta: Route.MetaFunction = () => [{ title: 'Post · Library Community' }];

export const links: Route.LinksFunction = () => [
  {
    rel: 'stylesheet',
    href: 'https://fonts.googleapis.com/css2?family=Gantari:wght@400..700&display=swap',
  },
];

export default function PostPage() {
  const { id } = useParams();
  const { status, user } = useAuth();
  const signedOutRedirect = useSignedOutRedirect();
  const postId = postIdFromPath(id);
  const isSignedIn = status === 'signed-in';
  const { postState, repostState, repost, setLiked, deletion } = usePostPage(
    isSignedIn ? postId : undefined
  );
  const post = postState.status === 'loaded' ? postState.post : undefined;
  const isOwnPost = post !== undefined && post.author.id === user?.id;
  const isNotFound = postId === undefined || postState.status === 'not-found';
  const isLoading = !isNotFound && postState.status === 'loading';
  const errorMessage = postState.status === 'failed' ? postState.message : undefined;

  if (signedOutRedirect) return <Navigate to={signedOutRedirect} replace />;

  return (
    <div className="min-h-screen bg-post-paper font-profile text-ink-950">
      <Navbar />
      <main aria-busy={isLoading}>
        {post && (
          <PostArticle
            post={post}
            repostState={repostState}
            onRepost={repost}
            onSetLiked={setLiked}
            onDelete={isOwnPost ? askToDeletePost : undefined}
          />
        )}
        {isNotFound && (
          <p className="px-4 py-24 text-center text-lg text-ink-700">
            This post doesn't exist, or you can't see it.
          </p>
        )}
        {errorMessage && (
          <div className="mx-auto max-w-md px-4 py-24">
            <ErrorAlert>{errorMessage}</ErrorAlert>
          </div>
        )}
      </main>
      <DeletePostDialog
        post={deletion.postToDelete}
        isDeleting={deletion.isDeleting}
        onCancel={deletion.cancelDeletion}
        onConfirm={deletion.confirmDeletion}
      />
    </div>
  );

  function askToDeletePost() {
    if (post) deletion.askToDelete(post);
  }
}
