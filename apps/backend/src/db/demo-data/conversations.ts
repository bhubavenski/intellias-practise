import type { DemoPostRef } from './posts.ts';

export type DemoReply = { author: string; text: string; likedBy: string[] };

export type DemoComment = DemoReply & {
  post: DemoPostRef;
  /** After the post was published; earlier than the time the seed runs. */
  hoursAfterPost: number;
  replies: DemoReply[];
};

export type DemoPostLikes = { post: DemoPostRef; likedBy: string[] };

export const DEMO_COMMENTS: DemoComment[] = [
  {
    post: { author: 'ivan', title: 'What Clean Code still gets right' },
    author: 'elena',
    text: 'The chapter on names is the one I give to every new colleague.',
    likedBy: ['ivan', 'maria'],
    hoursAfterPost: 2,
    replies: [
      {
        author: 'ivan',
        text: 'Same here. The rest they can argue with once they have read it.',
        likedBy: ['elena'],
      },
      {
        author: 'nikola',
        text: 'Which rules do you think aged the most?',
        likedBy: [],
      },
    ],
  },
  {
    post: { author: 'ivan', title: 'What Clean Code still gets right' },
    author: 'georgi',
    text: 'I disagree about comments, but I agree about names.',
    likedBy: [],
    hoursAfterPost: 30,
    replies: [],
  },
  {
    post: { author: 'maria', title: 'Two systems, one decision' },
    author: 'nikola',
    text: 'Writing the estimates down first is such a simple fix. Stealing it.',
    likedBy: ['maria', 'georgi'],
    hoursAfterPost: 5,
    replies: [{ author: 'maria', text: 'Let me know how it goes!', likedBy: ['nikola'] }],
  },
  {
    post: { author: 'elena', title: 'Why I reread The Mythical Man-Month' },
    author: 'ivan',
    text: 'The surgical team chapter is underrated. Most teams are the opposite of it.',
    likedBy: ['elena'],
    hoursAfterPost: 20,
    replies: [],
  },
  {
    post: { author: 'nikola', title: 'Deep Work in an open office' },
    author: 'desislava',
    text: 'How did you handle urgent questions during the quiet hours?',
    likedBy: [],
    hoursAfterPost: 4,
    replies: [
      {
        author: 'nikola',
        text: 'A phone call for anything truly urgent. There were two in a month.',
        likedBy: ['desislava', 'georgi'],
      },
    ],
  },
  {
    post: { author: 'desislava', title: 'A page of Meditations a day' },
    author: 'maria',
    text: 'Which translation are you reading?',
    likedBy: [],
    hoursAfterPost: 10,
    replies: [
      { author: 'desislava', text: "Gregory Hays's. It reads like a letter.", likedBy: ['maria'] },
    ],
  },
  {
    post: { author: 'desislava', title: 'Sapiens as a book club pick' },
    author: 'georgi',
    text: 'Count me in for the historian who disagrees.',
    likedBy: ['desislava'],
    hoursAfterPost: 6,
    replies: [],
  },
];

export const DEMO_POST_LIKES: DemoPostLikes[] = [
  {
    post: { author: 'ivan', title: 'What Clean Code still gets right' },
    likedBy: ['elena', 'maria', 'nikola', 'georgi'],
  },
  { post: { author: 'ivan', title: 'Refactoring in small steps' }, likedBy: ['elena'] },
  {
    post: { author: 'maria', title: 'Two systems, one decision' },
    likedBy: ['nikola', 'ivan', 'desislava'],
  },
  { post: { author: 'maria', title: 'Doors, kettles and onboarding flows' }, likedBy: ['ivan'] },
  {
    post: { author: 'elena', title: 'Why I reread The Mythical Man-Month' },
    likedBy: ['ivan', 'nikola'],
  },
  { post: { author: 'georgi', title: 'Zero to One, ten years on' }, likedBy: ['nikola'] },
  {
    post: { author: 'nikola', title: 'Deep Work in an open office' },
    likedBy: ['desislava', 'georgi', 'maria'],
  },
  {
    post: { author: 'desislava', title: 'A page of Meditations a day' },
    likedBy: ['maria', 'elena'],
  },
];
