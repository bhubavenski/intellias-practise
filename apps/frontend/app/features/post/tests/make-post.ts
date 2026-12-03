import type { Post } from '~/api/generated';

export function makePost(id: number, title: string): Post {
  return {
    id,
    author: { id: 8, name: 'maria', avatar: null },
    visibility: 'public',
    title,
    summary: 'The chapter on names changed how I review code.',
    body: 'I started it for the rules, and kept reading for the examples.',
    coverImage: { id: '3f1c2a9e-6b7d-4e8f-9a0b-1c2d3e4f5a6b', width: 1200, height: 800 },
    book: null,
    tags: [],
    likeCount: 0,
    commentCount: 0,
    likedByMe: false,
    isRepost: false,
    repostOf: null,
    repostCount: 0,
    createdAt: '2022-06-07T09:30:00.000Z',
    updatedAt: '2022-06-07T09:30:00.000Z',
  };
}
