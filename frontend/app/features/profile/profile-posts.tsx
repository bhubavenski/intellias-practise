import { DocumentTextIcon } from '@heroicons/react/24/outline';
import { EmptyState } from '~/components/ui/empty-state';
import { DeletePostDialog } from '~/features/post/delete-post-dialog';
import { usePostDeletion } from '~/features/post/post-deletion.hook';
import { ProfilePostCard } from './profile-post-card';
import { useUserPosts } from './profile-posts.hook';

type ProfilePostsProps = {
  userId: number;
  noPostsText: string;
  /** Lets the user edit and delete the posts, as on their own profile. */
  isOwnProfile: boolean;
};

export function ProfilePosts({ userId, noPostsText, isOwnProfile }: ProfilePostsProps) {
  const { postsState, leaveOut } = useUserPosts(userId);
  const deletion = usePostDeletion(leaveOut);
  const isLoading = postsState.status === 'loading';
  const posts = postsState.status === 'loaded' ? postsState.posts : [];
  const hasNoPosts = postsState.status === 'loaded' && posts.length === 0;
  const askToDelete = isOwnProfile ? deletion.askToDelete : undefined;

  return (
    <div aria-busy={isLoading}>
      {hasNoPosts && (
        <EmptyState icon={<DocumentTextIcon />} title="No posts yet">
          {noPostsText}
        </EmptyState>
      )}
      <div className="grid gap-x-4 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {posts.map((post) => (
          <ProfilePostCard key={post.id} post={post} onDelete={askToDelete} />
        ))}
      </div>
      <DeletePostDialog
        post={deletion.postToDelete}
        isDeleting={deletion.isDeleting}
        onCancel={deletion.cancelDeletion}
        onConfirm={deletion.confirmDeletion}
      />
    </div>
  );
}
