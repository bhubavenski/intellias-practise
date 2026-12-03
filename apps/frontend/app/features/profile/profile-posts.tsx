import { DocumentTextIcon, FunnelIcon } from '@heroicons/react/24/outline';
import { EmptyState } from '~/components/ui/empty-state';
import { DeletePostDialog } from '~/features/post/delete-post-dialog';
import { usePostDeletion } from '~/features/post/post-deletion.hook';
import { ProfilePostCard } from './profile-post-card';
import { ProfilePostFilters } from './profile-post-filters';
import { useProfilePosts } from './profile-posts.hook';

export function ProfilePosts({ userId, noPostsText, isOwnProfile }: ProfilePostsProps) {
  const profilePosts = useProfilePosts(userId);
  const { postsState, isFiltered } = profilePosts;
  const deletion = usePostDeletion(profilePosts.leaveOut);
  const isLoading = postsState.status === 'loading';
  const posts = postsState.status === 'loaded' ? postsState.posts : [];
  const isEmpty = postsState.status === 'loaded' && posts.length === 0;
  const showsNoPosts = isEmpty && !isFiltered;
  const showsNoMatch = isEmpty && isFiltered;
  const askToDelete = isOwnProfile ? deletion.askToDelete : undefined;

  return (
    <div aria-busy={isLoading}>
      <ProfilePostFilters
        address={profilePosts.address}
        bookTitle={profilePosts.bookTitle}
        tagOptions={profilePosts.tagOptions}
        bookOptions={profilePosts.bookOptions}
        showsVisibility={isOwnProfile}
        onAddTag={profilePosts.addTag}
        onRemoveTag={profilePosts.removeTag}
        onChooseBook={profilePosts.chooseBook}
        onRemoveBook={profilePosts.removeBook}
        onChooseArea={profilePosts.chooseArea}
        onChooseVisibility={profilePosts.chooseVisibility}
        onChooseType={profilePosts.chooseType}
      />
      <div className="mt-6">
        {showsNoPosts && (
          <EmptyState icon={<DocumentTextIcon />} title="No posts yet">
            {noPostsText}
          </EmptyState>
        )}
        {showsNoMatch && (
          <EmptyState icon={<FunnelIcon />} title="No posts match">
            Try fewer filters.{' '}
            <button
              type="button"
              onClick={profilePosts.clearFilters}
              className="cursor-pointer font-medium text-neutral-900 underline underline-offset-4"
            >
              Clear the filters
            </button>
          </EmptyState>
        )}
        <div className="grid gap-x-4 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((post) => (
            <ProfilePostCard key={post.id} post={post} onDelete={askToDelete} />
          ))}
        </div>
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

type ProfilePostsProps = {
  userId: number;
  noPostsText: string;
  /** Lets the user edit, delete and filter by visibility the posts, as on their own profile. */
  isOwnProfile: boolean;
};
