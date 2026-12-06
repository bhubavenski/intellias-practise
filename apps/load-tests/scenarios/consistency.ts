import { check } from 'k6';
import type { Options } from 'k6/options';
import type { Comment, Post } from '../../frontend/app/api/generated/types.gen.ts';
import {
  commentOnPostRequest,
  getPostRequest,
  likePostRequest,
  newRegistration,
  publishPost,
  publishPostRequest,
  readBody,
  register,
  registerRequest,
  send,
  sendAtOnce,
  type ApiResponse,
} from '../support/api.ts';
import { randomUuid } from '../support/random.ts';

const AT_ONCE = 20;

export const options: Options = {
  // Lets k6 send all of a batch's requests at the same time, instead of 6 at a time
  batch: AT_ONCE,
  batchPerHost: AT_ONCE,
  scenarios: {
    sameReaderLikesAtOnce: oneRun('sameReaderLikesAtOnce'),
    manyReadersLikeAtOnce: oneRun('manyReadersLikeAtOnce'),
    manyCommentsAtOnce: oneRun('manyCommentsAtOnce'),
    samePostSentManyTimes: oneRun('samePostSentManyTimes'),
    sameNameRegisteredAtOnce: oneRun('sameNameRegisteredAtOnce'),
  },
  // Every check must hold, as in a test: one that fails fails the run
  thresholds: { checks: ['rate==1'] },
};

export function sameReaderLikesAtOnce(): void {
  const author = register();
  const reader = register();
  const post = publishPost(author, { title: 'Liked many times by the same reader at once' });

  const answers = sendAtOnce(repeat(AT_ONCE, () => likePostRequest(reader, post.id)));
  check(answers, {
    'answers 204 to every like of the same reader': (all) => all.every(isNoContent),
  });

  const liked = readPost(send(getPostRequest(reader, post.id)));
  check(liked, {
    'counts the likes of the same reader once': (stored) => stored.likeCount === 1,
    'shows the post as liked by the reader': (stored) => stored.likedByMe,
  });
}

export function manyReadersLikeAtOnce(): void {
  const author = register();
  const readers = repeat(AT_ONCE, () => register());
  const post = publishPost(author, { title: 'Liked by many readers at once' });

  const answers = sendAtOnce(readers.map((reader) => likePostRequest(reader, post.id)));
  check(answers, {
    'answers 204 to every reader\'s like': (all) => all.every(isNoContent),
  });

  const liked = readPost(send(getPostRequest(author, post.id)));
  check(liked, {
    'counts every reader\'s like': (stored) => stored.likeCount === AT_ONCE,
  });
}

export function manyCommentsAtOnce(): void {
  const author = register();
  const readers = repeat(AT_ONCE, () => register());
  const post = publishPost(author, { title: 'Commented by many readers at once' });

  const answers = sendAtOnce(
    readers.map((reader, number) => commentOnPostRequest(reader, post.id, `Comment ${number}`))
  );
  check(answers, {
    'answers 201 to every comment': (all) => all.every((answer) => answer.status === 201),
    'gives every comment its own id': (all) => {
      const ids = all.map((answer) => readBody<{ comment: Comment }>(answer).comment.id);
      return new Set(ids).size === AT_ONCE;
    },
  });

  const commented = readPost(send(getPostRequest(author, post.id)));
  check(commented, {
    'counts every comment': (stored) => stored.commentCount === AT_ONCE,
  });
}

export function samePostSentManyTimes(): void {
  const author = register();
  const idempotencyKey = randomUuid();

  const answers = sendAtOnce(
    repeat(AT_ONCE, () =>
      publishPostRequest(author, { title: 'Sent many times with one key' }, idempotencyKey)
    )
  );
  check(answers, {
    'answers 201 to every request with the key': (all) =>
      all.every((answer) => answer.status === 201),
    'publishes the post once': (all) => {
      const published = all.filter((answer) => answer.headers['Idempotent-Replayed'] === undefined);
      return published.length === 1;
    },
    'answers the same post to every request': (all) => {
      const ids = all.map((answer) => readBody<{ post: Post }>(answer).post.id);
      return new Set(ids).size === 1;
    },
  });
}

export function sameNameRegisteredAtOnce(): void {
  const registration = newRegistration();

  const answers = sendAtOnce(
    repeat(AT_ONCE, (number) =>
      registerRequest({ ...registration, email: `${number}${registration.email}` })
    )
  );
  check(answers, {
    'creates the user once': (all) => all.filter((answer) => answer.status === 201).length === 1,
    'answers 409 to the others': (all) =>
      all.filter((answer) => answer.status === 409).length === AT_ONCE - 1,
  });
}

function oneRun(scenarioName: string) {
  return {
    executor: 'shared-iterations',
    vus: 1,
    iterations: 1,
    exec: scenarioName,
  } as const;
}

function repeat<Item>(times: number, makeItem: (number: number) => Item): Item[] {
  return Array.from({ length: times }, (_, number) => makeItem(number));
}

function isNoContent(answer: ApiResponse): boolean {
  return answer.status === 204;
}

function readPost(response: ApiResponse): Post {
  return readBody<{ post: Post }>(response).post;
}
