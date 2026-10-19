/** A post by its author and title, which no two demo posts share. */
export type DemoPostRef = { author: string; title: string };

/** The two colors of a generated cover's gradient. */
export type DemoCover = { from: string; to: string };

export type DemoPost = DemoPostRef & {
  summary: string | null;
  body: string;
  bookKey: string | null;
  /** Names of tags from the tags seed. */
  tags: string[];
  visibility: 'public' | 'private';
  daysAgo: number;
  cover: DemoCover | null;
};

export type DemoRepost = {
  author: string;
  repostOf: DemoPostRef;
  body: string;
  daysAgo: number;
};

export const DEMO_POSTS: DemoPost[] = [
  {
    author: 'ivan',
    title: 'What Clean Code still gets right',
    summary: 'Some of the rules have aged, but the chapter on names is still the one I quote most.',
    body: `I reread Clean Code for our team's book club, expecting to argue with most of it. Some advice has aged: short functions at any cost, comments as a failure. But the chapter on meaningful names holds up completely.

A name that says what a value is saves every reader a trip into the code. We started reviewing names first in our pull requests, and the reviews got shorter.`,
    bookKey: 'OL17618370W',
    tags: ['Software engineering', 'Programming'],
    visibility: 'public',
    daysAgo: 21,
    cover: { from: '#1f3b57', to: '#c9773a' },
  },
  {
    author: 'ivan',
    title: 'Refactoring in small steps',
    summary: 'Fowler made me stop rewriting and start moving one small piece at a time.',
    body: `The biggest lesson of Refactoring isn't any one technique. It's the rhythm: change one small thing, run the tests, commit, repeat.

I tried it on a module everyone was afraid to touch. Forty tiny commits later it was readable, and at no point was the build red for more than a minute.`,
    bookKey: 'OL16551230W',
    tags: ['Software engineering', 'Testing'],
    visibility: 'public',
    daysAgo: 9,
    cover: null,
  },
  {
    author: 'ivan',
    title: "The Pragmatic Programmer's tracer bullets",
    summary: null,
    body: `Tracer bullets: build a thin version of the whole path first, end to end, then thicken it. It's the opposite of finishing the database layer before anyone has seen a screen.

We used it for our sign-up flow this sprint, and the first demo came a week earlier than usual.`,
    bookKey: 'OL5748544W',
    tags: ['Programming'],
    visibility: 'public',
    daysAgo: 1,
    cover: null,
  },
  {
    author: 'maria',
    title: 'Two systems, one decision',
    summary: 'How Kahneman changed the way I run product reviews: slower questions, fewer anchors.',
    body: `Thinking, Fast and Slow describes two ways we think: fast and intuitive, slow and deliberate. Most product decisions I've seen were made by the fast one, then defended by the slow one.

We now ask everyone to write their estimate down before the discussion starts. The first number said out loud no longer anchors the whole room.`,
    bookKey: 'OL15992072W',
    tags: ['Psychology', 'Product management'],
    visibility: 'public',
    daysAgo: 14,
    cover: { from: '#2d2a4a', to: '#e0a458' },
  },
  {
    author: 'maria',
    title: 'Doors, kettles and onboarding flows',
    summary:
      'If people push a door that should be pulled, the door is wrong. Our onboarding had a few of those.',
    body: `Norman's examples are doors and kettles, but every one of them maps to software. When users get something wrong again and again, the design is telling them the wrong thing.

We watched five new users sign up without helping them. Three of them looked for a button that didn't exist. It exists now.`,
    bookKey: 'OL1879162W',
    tags: ['Design', 'Psychology'],
    visibility: 'public',
    daysAgo: 7,
    cover: null,
  },
  {
    author: 'maria',
    title: 'Notes for my next roadmap review',
    summary: null,
    body: `Ask for written estimates before the meeting. Bring the user interviews, not my summary of them. Leave the last ten minutes for what we decided not to do.`,
    bookKey: null,
    tags: ['Product management'],
    visibility: 'private',
    daysAgo: 3,
    cover: null,
  },
  {
    author: 'elena',
    title: 'Why I reread The Mythical Man-Month',
    summary: 'Fifty years old, and still the best explanation of why late projects get later.',
    body: `Brooks's law says that adding people to a late project makes it later. Everyone quotes it; few remember why: new people need time to learn, and every new person adds paths of communication.

The chapter that surprised me this time was the one on the surgical team. One person writes the critical code, and everyone else makes that person faster.`,
    bookKey: 'OL3510570W',
    tags: ['Software engineering', 'Management'],
    visibility: 'public',
    daysAgo: 18,
    cover: { from: '#123c3a', to: '#9cc5a1' },
  },
  {
    author: 'elena',
    title: 'Habits over goals',
    summary:
      'A goal is a result; a system is what you do every day. I only ever finished the second kind.',
    body: `Atomic Habits argues that you don't rise to the level of your goals, you fall to the level of your systems. My goal was to finish a math book a month. My system is now one proof before breakfast.

Three months in, I've finished two books, which is fewer than the goal and more than any year before.`,
    bookKey: 'OL17930368W',
    tags: ['Productivity'],
    visibility: 'public',
    daysAgo: 6,
    cover: null,
  },
  {
    author: 'georgi',
    title: 'Zero to One, ten years on',
    summary:
      'Competition is for losers, says Thiel. Rereading it, I agree with the question more than the answer.',
    body: `Thiel's question still works: what important truth do very few people agree with you on? It's a good filter for any business idea.

His answer, build a monopoly, reads differently now. But the chapter on secrets, the things nobody has noticed yet, is worth the whole book.`,
    bookKey: 'OL17078706W',
    tags: ['Entrepreneurship', 'Economics'],
    visibility: 'public',
    daysAgo: 11,
    cover: { from: '#3a1f1f', to: '#d9a441' },
  },
  {
    author: 'georgi',
    title: 'The Lean Startup for a book club',
    summary: null,
    body: `We ran our reading group like an experiment: one change a month, and a measure of whether it worked. Shorter books: more people finished. A fixed day: more people came.

Build, measure, learn works for small things too.`,
    bookKey: 'OL16086010W',
    tags: ['Entrepreneurship', 'Product management'],
    visibility: 'public',
    daysAgo: 4,
    cover: null,
  },
  {
    author: 'nikola',
    title: 'Deep Work in an open office',
    summary: 'Two hours without chat, every morning, for the whole team. It took a month to stick.',
    body: `Newport says the ability to focus without distraction is becoming rare and valuable at the same time. Our team had none of it: the chat was open all day.

We now keep the first two hours of every morning free of meetings and messages. The first week was awkward. By the fourth, nobody wanted to go back.`,
    bookKey: 'OL17713267W',
    tags: ['Productivity', 'Leadership'],
    visibility: 'public',
    daysAgo: 8,
    cover: { from: '#1d2b3a', to: '#7fa7c9' },
  },
  {
    author: 'desislava',
    title: 'A page of Meditations a day',
    summary: 'Marcus Aurelius wrote it for himself, not for us, and that is why it works.',
    body: `Meditations was never meant to be published. It's an emperor reminding himself to be patient, again and again, which makes it the most honest book I've read this year.

I read one page each evening. Some nights it's a single line that stays with me: you have power over your mind, not outside events.`,
    bookKey: 'OL28521353W',
    tags: ['Philosophy', 'Classics'],
    visibility: 'public',
    daysAgo: 12,
    cover: { from: '#3b3326', to: '#c2b280' },
  },
  {
    author: 'desislava',
    title: 'Sapiens as a book club pick',
    summary: 'Big claims, short chapters, and the best arguments our club has had all year.',
    body: `Sapiens is easy to argue with, which is exactly what makes it a good book club pick. Its claim that shared stories let strangers cooperate split our group in half.

Next month we read something narrower, to check the big claims against a historian who disagrees.`,
    bookKey: 'OL17075811W',
    tags: ['History', 'Science'],
    visibility: 'public',
    daysAgo: 2,
    cover: null,
  },
];

/** After the posts, which they point to. */
export const DEMO_REPOSTS: DemoRepost[] = [
  {
    author: 'nikola',
    repostOf: { author: 'maria', title: 'Two systems, one decision' },
    body: 'Worth it for the idea of writing estimates down before the meeting alone.',
    daysAgo: 5,
  },
  {
    author: 'elena',
    repostOf: { author: 'ivan', title: 'What Clean Code still gets right' },
    body: '',
    daysAgo: 1,
  },
  {
    author: 'georgi',
    repostOf: { author: 'nikola', title: 'Deep Work in an open office' },
    body: 'We are trying this next week.',
    daysAgo: 3,
  },
];
