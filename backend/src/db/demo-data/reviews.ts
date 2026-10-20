/** A review's scores; the scales left out are the ones the reviewer didn't score. */
export type DemoScores = {
  overall: number;
  difficulty?: number;
  depth?: number;
  relevance?: number;
  applicability?: number;
  timeliness?: number;
};

export type DemoReview = {
  reader: string;
  /** The work key of a book of the catalog. */
  bookKey: string;
  scores: DemoScores;
  text: string;
  daysAgo: number;
};

/** How many books of their interests each reader scores without a text, besides their texts. */
export const SCORED_BOOKS_PER_READER = 25;

/** Reviews with a text, which the readers write about the best known books of their interests. */
export const WRITTEN_REVIEWS: DemoReview[] = [
  {
    reader: 'ivan',
    bookKey: 'OL17618370W',
    scores: { overall: 5, difficulty: 2, depth: 4, applicability: 5, timeliness: 3 },
    text: 'The chapter on names changed how I review code. The Java examples show their age, but every rule about names still holds.',
    daysAgo: 3,
  },
  {
    reader: 'ivan',
    bookKey: 'OL5748544W',
    scores: { overall: 5, difficulty: 2, depth: 3, applicability: 5, timeliness: 4 },
    text: 'Short chapters you can read on the bus, and almost every one ends with something to try the next day.',
    daysAgo: 12,
  },
  {
    reader: 'ivan',
    bookKey: 'OL17820325W',
    scores: { overall: 4, difficulty: 3, depth: 4, applicability: 5 },
    text: 'The catalog of refactorings is a reference more than a read, but the first two chapters are worth reading slowly.',
    daysAgo: 30,
  },
  {
    reader: 'ivan',
    bookKey: 'OL19809141W',
    scores: { overall: 3, difficulty: 3, depth: 3, relevance: 3 },
    text: 'Good on dependencies pointing inwards, but it repeats itself, and the examples stay at the level of boxes and arrows.',
    daysAgo: 45,
  },
  {
    reader: 'ivan',
    bookKey: 'OL16942701W',
    scores: { overall: 4, difficulty: 1, depth: 3, applicability: 4, timeliness: 2 },
    text: 'The jokes are dated, the patterns are not. A friendly way in before the Gang of Four.',
    daysAgo: 60,
  },
  {
    reader: 'nikola',
    bookKey: 'OL3510570W',
    scores: { overall: 5, difficulty: 2, depth: 4, timeliness: 3 },
    text: 'Written about a project from the sixties, and still the best explanation of why adding people to a late project makes it later.',
    daysAgo: 5,
  },
  {
    reader: 'nikola',
    bookKey: 'OL19542983W',
    scores: { overall: 5, difficulty: 2, depth: 3, applicability: 4, timeliness: 5 },
    text: 'Finally numbers instead of opinions about delivery. The four key metrics are now on our team board.',
    daysAgo: 18,
  },
  {
    reader: 'nikola',
    bookKey: 'OL19730495W',
    scores: { overall: 4, difficulty: 2, applicability: 4 },
    text: 'Long, and the case studies blur together, but the three ways are a good map of where to start.',
    daysAgo: 70,
  },
  {
    reader: 'elena',
    bookKey: 'OL4781294W',
    scores: { overall: 5, difficulty: 5, depth: 5, relevance: 5, timeliness: 4 },
    text: 'Not a book to read cover to cover. Keep it on the desk and work through the exercises of one chapter at a time.',
    daysAgo: 7,
  },
  {
    reader: 'elena',
    bookKey: 'OL19546865W',
    scores: { overall: 4, difficulty: 1, depth: 2, applicability: 4 },
    text: 'The drawings make recursion and graphs click for beginners. Too light for anyone who has taken an algorithms course.',
    daysAgo: 20,
  },
  {
    reader: 'elena',
    bookKey: 'OL3267304W',
    scores: { overall: 5, difficulty: 5, depth: 5, timeliness: 3 },
    text: 'Hard, slow and worth every evening. It teaches how to think about programs, not a language.',
    daysAgo: 90,
  },
  {
    reader: 'georgi',
    bookKey: 'OL17422847W',
    scores: { overall: 4, difficulty: 2, applicability: 5, timeliness: 3 },
    text: 'Written by the author of pandas, so the examples go straight to what you need for a report.',
    daysAgo: 9,
  },
  {
    reader: 'georgi',
    bookKey: 'OL19882532W',
    scores: { overall: 4, difficulty: 1, depth: 3, applicability: 5 },
    text: 'Clear on joins and grouping, which is most of what I needed to stop asking the developers for every report.',
    daysAgo: 25,
  },
  {
    reader: 'desislava',
    bookKey: 'OL13814659W',
    scores: { overall: 5, difficulty: 4, depth: 5, applicability: 5, timeliness: 3 },
    text: 'The tools have changed since it was written, the way of attacking an application has not.',
    daysAgo: 14,
  },
  {
    reader: 'desislava',
    bookKey: 'OL16509463W',
    scores: { overall: 4, difficulty: 5, depth: 5, applicability: 4 },
    text: 'The labs are the book. Set aside a weekend for each chapter and a virtual machine you can throw away.',
    daysAgo: 40,
  },
  {
    reader: 'maria',
    bookKey: 'OL19546300W',
    scores: { overall: 4, difficulty: 2, depth: 3, applicability: 4, timeliness: 3 },
    text: 'A gentle start with React. Some examples still use class components, so read it next to the current docs.',
    daysAgo: 6,
  },
  {
    reader: 'maria',
    bookKey: 'OL19723004W',
    scores: { overall: 5, difficulty: 3, depth: 4, applicability: 5 },
    text: 'Every trick solves a problem I had last week. The best CSS book for someone who already knows CSS.',
    daysAgo: 33,
  },
  {
    reader: 'petar',
    bookKey: 'OL15444205W',
    scores: { overall: 4, difficulty: 3, depth: 4, timeliness: 4 },
    text: 'The first half is the best introduction to JavaScript I know. The projects at the end are harder than they look.',
    daysAgo: 4,
  },
  {
    reader: 'petar',
    bookKey: 'OL21655070W',
    scores: { overall: 5, difficulty: 3, depth: 4, applicability: 5, timeliness: 5 },
    text: 'Short items that each fix a real habit. Item by item, our types got narrower and our bugs fewer.',
    daysAgo: 11,
  },
  {
    reader: 'petar',
    bookKey: 'OL17823439W',
    scores: { overall: 4, difficulty: 4, depth: 5 },
    text: 'Goes deeper into scope and closures than I thought I needed, and then I needed it.',
    daysAgo: 52,
  },
  {
    reader: 'stefan',
    bookKey: 'OL25783599W',
    scores: { overall: 5, difficulty: 3, depth: 4, applicability: 5, timeliness: 4 },
    text: 'Every Java developer should read the items on equals, generics and immutability at least once.',
    daysAgo: 8,
  },
  {
    reader: 'stefan',
    bookKey: 'OL8955978W',
    scores: { overall: 3, difficulty: 2, applicability: 4, timeliness: 2 },
    text: 'Fine for the basics, but this edition predates Spring Boot, so half of the setup is no longer needed.',
    daysAgo: 27,
  },
  {
    reader: 'stefan',
    bookKey: 'OL19547194W',
    scores: { overall: 4, difficulty: 3, depth: 3, relevance: 4, timeliness: 4 },
    text: 'Read it before splitting a monolith, not after. The chapter on deciding where to cut saved us months.',
    daysAgo: 48,
  },
  {
    reader: 'viktoria',
    bookKey: 'OL19543288W',
    scores: { overall: 5, difficulty: 3, depth: 4, applicability: 5, timeliness: 4 },
    text: 'The notebooks that come with it are half of the value. The best practical start in machine learning.',
    daysAgo: 2,
  },
  {
    reader: 'viktoria',
    bookKey: 'OL19541947W',
    scores: { overall: 4, difficulty: 3, depth: 3, applicability: 4 },
    text: 'Explains neural networks without drowning in math, written by the author of Keras.',
    daysAgo: 19,
  },
  {
    reader: 'viktoria',
    bookKey: 'OL19932156W',
    scores: { overall: 5, difficulty: 4, depth: 5, timeliness: 4 },
    text: 'The book that made me stop writing Java in Python. The data model chapter is the key to the rest.',
    daysAgo: 37,
  },
  {
    reader: 'kalina',
    bookKey: 'OL16117040W',
    scores: { overall: 5, difficulty: 1, depth: 3, applicability: 5 },
    text: 'Exactly what the title says. I give it to everyone who joins our team and has never used a terminal.',
    daysAgo: 10,
  },
  {
    reader: 'kalina',
    bookKey: 'OL13814659W',
    scores: { overall: 4, difficulty: 4, depth: 5, timeliness: 2 },
    text: 'Thorough, but some chapters describe browsers that no longer exist. Read the newer cheat sheets next to it.',
    daysAgo: 44,
  },
  {
    reader: 'martin',
    bookKey: 'OL4617640W',
    scores: { overall: 5, difficulty: 3, depth: 4, timeliness: 3 },
    text: 'Two hundred pages that explain a language completely. The exercises are still the best way to learn pointers.',
    daysAgo: 15,
  },
  {
    reader: 'martin',
    bookKey: 'OL1854541W',
    scores: { overall: 3, difficulty: 4, depth: 4, relevance: 3 },
    text: 'Covers everything a course needs, in a dry way. Good to look things up, hard to read from start to end.',
    daysAgo: 63,
  },
  {
    reader: 'radoslav',
    bookKey: 'OL19542950W',
    scores: { overall: 5, difficulty: 3, depth: 5, applicability: 5, timeliness: 4 },
    text: 'Explains what happens inside the cluster, not only which YAML to write.',
    daysAgo: 1,
  },
  {
    reader: 'radoslav',
    bookKey: 'OL20033477W',
    scores: { overall: 3, difficulty: 2, applicability: 3, timeliness: 2 },
    text: 'A good start, but Docker moved fast and many commands here are already deprecated.',
    daysAgo: 35,
  },
  {
    reader: 'yana',
    bookKey: 'OL28961766W',
    scores: { overall: 4, difficulty: 2, depth: 3, applicability: 5, timeliness: 5 },
    text: 'Builds one real app through the whole book, which keeps it practical. State management could be clearer.',
    daysAgo: 13,
  },
  {
    reader: 'yana',
    bookKey: 'OL19541946W',
    scores: { overall: 5, difficulty: 3, depth: 4, applicability: 4 },
    text: 'Written by people from JetBrains, so it explains why Kotlin works the way it does, not only how.',
    daysAgo: 41,
  },
  {
    reader: 'boris',
    bookKey: 'OL15705149W',
    scores: { overall: 5, difficulty: 4, depth: 5, applicability: 5, timeliness: 3 },
    text: 'The chapters on indexes and query plans are worth the price alone, even if you run Postgres.',
    daysAgo: 16,
  },
  {
    reader: 'boris',
    bookKey: 'OL16178433W',
    scores: { overall: 4, difficulty: 2, depth: 3, applicability: 5 },
    text: 'I recognised half of our schema in it, with a fix next to each mistake.',
    daysAgo: 58,
  },
  {
    reader: 'hristo',
    bookKey: 'OL17348524W',
    scores: { overall: 5, difficulty: 3, depth: 4, timeliness: 4 },
    text: 'In the spirit of the C book: compact, precise, and the examples are small programs you would really write.',
    daysAgo: 21,
  },
  {
    reader: 'hristo',
    bookKey: 'OL19080231W',
    scores: { overall: 4, difficulty: 4, depth: 4, applicability: 3, timeliness: 5 },
    text: 'The chapter on ownership needs two readings. After that, the compiler stops feeling like an enemy.',
    daysAgo: 50,
  },
  {
    reader: 'vesela',
    bookKey: 'OL1961692W',
    scores: { overall: 4, difficulty: 2, depth: 3, applicability: 4, timeliness: 3 },
    text: 'Short and concrete: watch Kent Beck write tests first for a whole feature, then try it yourself.',
    daysAgo: 17,
  },
  {
    reader: 'vesela',
    bookKey: 'OL20028554W',
    scores: { overall: 4, difficulty: 3, depth: 4, relevance: 3, timeliness: 4 },
    text: 'Not really about testing, but the chapters on error budgets changed how we decide when to stop shipping.',
    daysAgo: 66,
  },
];
