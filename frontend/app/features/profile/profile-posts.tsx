import { DocumentTextIcon } from '@heroicons/react/24/outline';
import { EmptyState } from '~/components/ui/empty-state';
import { ProfilePostCard } from './profile-post-card';
import { useUserPosts } from './profile-posts.hook';

type ProfilePostsProps = { userId: number };

export function ProfilePosts({ userId }: ProfilePostsProps) {
  const postsState = useUserPosts(userId);
  const isLoading = postsState.status === 'loading';
  const posts = postsState.status === 'loaded' ? postsState.posts : [];
  const hasNoPosts = postsState.status === 'loaded' && posts.length === 0;

  return (
    <div aria-busy={isLoading}>
      {hasNoPosts && (
        <EmptyState icon={<DocumentTextIcon />} title="No posts yet">
          The posts you write will show here.
        </EmptyState>
      )}
      <div className="grid gap-x-4 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {posts.map((post) => (
          <ProfilePostCard key={post.id} post={post} />
        ))}
      </div>
    </div>
  );
}
