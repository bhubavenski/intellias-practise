import type { Comment } from '~/api/generated';

export function makeComment(id: number, overrides: Partial<Comment> = {}): Comment {
  return {
    id,
    postId: 101,
    author: { id: 7, name: 'ivan', avatar: null },
    text: `Comment number ${id}`,
    parentCommentId: null,
    replyCount: 0,
    likeCount: 0,
    likedByMe: false,
    createdAt: '2025-06-30T09:00:00.000Z',
    ...overrides,
  };
}
