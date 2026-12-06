import { check, sleep } from 'k6';
import type { Options } from 'k6/options';
import type { BookListItem, Post } from '../../frontend/app/api/generated/types.gen.ts';
import {
  commentOnPostRequest,
  getBookRequest,
  getBooksRequest,
  getCommentsRequest,
  getPostRequest,
  getTrendingFeedRequest,
  likePostRequest,
  publishPost,
  publishPostRequest,
  readBody,
  register,
  send,
  type ApiResponse,
  type Reader,
} from '../support/api.ts';
import { happens, pickRandom, randomUuid } from '../support/random.ts';

const PEAK_READERS = Number(__ENV.PEAK_READERS ?? 20);
const HOLD = __ENV.HOLD ?? '2m';
const TOKEN_LIFETIME_MS = 10 * 60 * 1000;
const POSTS_TO_READ = 10;

export const options: Options = {
  scenarios: {
    readers: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '30s', target: PEAK_READERS },
        { duration: HOLD, target: PEAK_READERS },
        { duration: '30s', target: 0 },
      ],
      gracefulRampDown: '10s',
    },
  },
  thresholds: {
    // A 4xx counts as failed too: no reader of this scenario sends a request that the API refuses
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<1000'],
    checks: ['rate>0.99'],
  },
};

// Each virtual user has its own copy of these, and keeps one reader across its sessions
let reader: Reader | undefined;
let readerSignedInAt = 0;

/** Publishes the posts that the readers find in the feed, on a database that has none. */
export function setup(): void {
  const author = register();
  for (let number = 1; number <= POSTS_TO_READ; number += 1) {
    publishPost(author, {
      title: `A post for the readers to find, number ${number}`,
      body: 'The body of a post that the load test publishes before its readers arrive.',
    });
  }
}

/** One visit of a reader: the feed first, then what a reader does in it. */
export default function (): void {
  const signedIn = toSignedInReader();

  const posts = browseFeed(signedIn);
  think();

  const post = pickRandom(posts);
  if (post) {
    readPost(signedIn, post);
    if (happens(0.3)) likePost(signedIn, post);
    if (happens(0.1)) commentOnPost(signedIn, post);
  }

  if (happens(0.4)) browseBooks(signedIn);
  if (happens(0.05)) publishOwnPost(signedIn);

  think();
}

function toSignedInReader(): Reader {
  const expired = Date.now() - readerSignedInAt > TOKEN_LIFETIME_MS;
  if (reader === undefined || expired) {
    reader = register();
    readerSignedInAt = Date.now();
  }
  return reader;
}

function browseFeed(signedIn: Reader): Post[] {
  const firstPage = send(getTrendingFeedRequest(signedIn, {}));
  check(firstPage, { 'loads the first page of the feed': isOk });
  if (!isOk(firstPage)) return [];

  const page = readBody<FeedAnswer>(firstPage);
  if (page.nextOffset !== null && happens(0.4)) {
    think();
    const secondPage = send(
      getTrendingFeedRequest(signedIn, { rankedAt: page.rankedAt, offset: page.nextOffset })
    );
    check(secondPage, { 'loads the second page of the feed': isOk });
  }
  return page.posts;
}

function readPost(signedIn: Reader, post: Post): void {
  check(send(getPostRequest(signedIn, post.id)), { 'opens a post': isOk });
  check(send(getCommentsRequest(signedIn, post.id)), { 'loads the comments of a post': isOk });
  think();
}

function likePost(signedIn: Reader, post: Post): void {
  const answer = send(likePostRequest(signedIn, post.id));
  check(answer, { 'likes a post': (liked) => liked.status === 204 });
}

function commentOnPost(signedIn: Reader, post: Post): void {
  const answer = send(commentOnPostRequest(signedIn, post.id, 'A comment from the load test'));
  check(answer, { 'comments on a post': (commented) => commented.status === 201 });
}

function browseBooks(signedIn: Reader): void {
  const list = send(getBooksRequest(signedIn));
  check(list, { 'lists the books': isOk });
  if (!isOk(list)) return;

  const book = pickRandom(readBody<BooksAnswer>(list).books);
  if (book) {
    check(send(getBookRequest(signedIn, book.openLibraryKey)), { 'opens a book': isOk });
  }
}

function publishOwnPost(signedIn: Reader): void {
  const answer = send(
    publishPostRequest(signedIn, { title: 'A post from the load test' }, randomUuid())
  );
  check(answer, { 'publishes a post': (published) => published.status === 201 });
}

/** A reader looks at the page before the next move. */
function think(): void {
  sleep(1 + Math.random() * 2);
}

function isOk(answer: ApiResponse): boolean {
  return answer.status === 200;
}

type FeedAnswer = {
  posts: Post[];
  rankedAt: string;
  nextOffset: number | null;
};

type BooksAnswer = {
  books: BookListItem[];
};
