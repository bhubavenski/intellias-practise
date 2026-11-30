/**
 * Writes generated/open-library-books.generated.json from Open Library's Search API: each topic's most read
 * programming books. Run with `pnpm run db:fetch-books`.
 */

import { logger } from '@library-community/service-lib';
import fs from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { EXCLUDED_BOOKS } from './excluded-open-library-books.ts';
import {
  collectBooks,
  searchPageSchema,
  type SeedBook,
  type Topic,
  type TopicWorks,
} from './open-library-books.ts';

const OUT_FILE = new URL('../generated/open-library-books.generated.json', import.meta.url);

const TOPICS: Topic[] = [
  {
    tagName: 'JavaScript',
    area: 'languages',
    query: 'subject:"javascript (computer program language)" OR title:javascript',
  },
  { tagName: 'TypeScript', area: 'languages', query: 'subject:typescript OR title:typescript' },
  {
    tagName: 'Python',
    area: 'languages',
    query: 'subject:"python (computer program language)" OR title:python',
  },
  {
    tagName: 'Java',
    area: 'languages',
    query: '(subject:"java (computer program language)" OR title:java) -title:javascript',
  },
  { tagName: 'C#', area: 'languages', query: 'subject:"c# (computer program language)"' },
  {
    tagName: 'C',
    area: 'languages',
    query: 'subject:"c (computer program language)" OR title:"c programming"',
  },
  { tagName: 'C++', area: 'languages', query: 'subject:"c++ (computer program language)"' },
  {
    tagName: 'Go',
    area: 'languages',
    query: 'subject:"go (computer program language)" OR title:golang OR title:"go programming"',
  },
  {
    tagName: 'Rust',
    area: 'languages',
    query: 'subject:"rust (computer program language)" OR title:rust',
  },
  {
    tagName: 'Kotlin',
    area: 'languages',
    query: 'subject:"kotlin (computer program language)" OR title:kotlin',
  },
  {
    tagName: 'Swift',
    area: 'languages',
    query: 'subject:"swift (computer program language)" OR title:swift',
  },
  {
    tagName: 'PHP',
    area: 'languages',
    query: 'subject:"php (computer program language)" OR title:php',
  },
  {
    tagName: 'Ruby',
    area: 'languages',
    query: 'subject:"ruby (computer program language)" OR title:ruby',
  },
  {
    tagName: 'HTML',
    area: 'frontend',
    query: 'subject:"html (document markup language)" OR title:html',
  },
  { tagName: 'CSS', area: 'frontend', query: 'subject:"cascading style sheets" OR title:css' },
  { tagName: 'React', area: 'frontend', query: 'title:react -title:"react native"' },
  { tagName: 'Angular', area: 'frontend', query: 'title:angular OR subject:angularjs' },
  { tagName: 'Vue.js', area: 'frontend', query: 'title:vue' },
  { tagName: 'Node.js', area: 'backend', query: 'subject:"node.js" OR title:node' },
  {
    tagName: 'Spring',
    area: 'backend',
    query:
      'title:"spring boot" OR title:"spring framework" OR title:"spring in action" OR title:"spring microservices"',
  },
  { tagName: 'Django', area: 'backend', query: 'title:django' },
  { tagName: 'Flask', area: 'backend', query: 'title:flask' },
  {
    tagName: 'ASP.NET',
    area: 'backend',
    query: 'title:"asp.net" OR title:".net core" OR subject:"microsoft .net framework"',
  },
  { tagName: 'Ruby on Rails', area: 'backend', query: 'title:rails' },
  { tagName: 'Laravel', area: 'backend', query: 'title:laravel' },
  {
    tagName: 'Android',
    area: 'mobile',
    query: 'subject:"android (electronic resource)" OR title:android',
  },
  {
    tagName: 'iOS',
    area: 'mobile',
    query: 'subject:"ios (electronic resource)" OR title:ios OR title:iphone',
  },
  { tagName: 'Flutter', area: 'mobile', query: 'title:flutter' },
  { tagName: 'React Native', area: 'mobile', query: 'title:"react native"' },
  {
    tagName: 'SQL',
    area: 'databases',
    query: 'subject:"sql (computer program language)" OR title:sql',
  },
  { tagName: 'PostgreSQL', area: 'databases', query: 'title:postgresql OR title:postgres' },
  { tagName: 'MySQL', area: 'databases', query: 'title:mysql' },
  { tagName: 'MongoDB', area: 'databases', query: 'title:mongodb' },
  { tagName: 'Redis', area: 'databases', query: 'title:redis' },
  { tagName: 'Security', area: 'security', query: 'subject:"computer security"' },
  {
    tagName: 'Cryptography',
    area: 'security',
    query: 'title:cryptography OR title:cryptographic OR title:encryption',
  },
  {
    tagName: 'Ethical hacking',
    area: 'security',
    query: 'subject:"penetration testing (computer security)" OR title:hacking OR title:hacker',
  },
  { tagName: 'DevOps', area: 'devops', query: 'subject:devops OR title:devops' },
  { tagName: 'Docker', area: 'devops', query: 'title:docker' },
  { tagName: 'Kubernetes', area: 'devops', query: 'title:kubernetes' },
  { tagName: 'AWS', area: 'devops', query: 'subject:"amazon web services (firm)" OR title:aws' },
  { tagName: 'Linux', area: 'devops', query: 'subject:linux OR title:linux' },
  { tagName: 'Git', area: 'devops', query: 'title:git OR title:github' },
  {
    tagName: 'Software architecture',
    area: 'architecture',
    query: 'subject:"software architecture" OR title:"software architecture"',
  },
  { tagName: 'Programming', area: 'architecture', query: 'subject:"computer programming"' },
  {
    tagName: 'Software engineering',
    area: 'architecture',
    query: 'subject:"software engineering"',
  },
  {
    tagName: 'Design patterns',
    area: 'architecture',
    query: 'subject:"software patterns" OR title:"design patterns"',
  },
  {
    tagName: 'Microservices',
    area: 'architecture',
    query: 'subject:microservices OR title:microservices',
  },
  {
    tagName: 'Domain-driven design',
    area: 'architecture',
    query: 'title:"domain-driven" OR title:"domain driven"',
  },
  {
    tagName: 'Clean code',
    area: 'architecture',
    query:
      'title:"clean code" OR title:"clean architecture" OR title:refactoring OR subject:refactoring',
  },
  { tagName: 'Agile', area: 'architecture', query: 'subject:"agile software development"' },
  {
    tagName: 'Testing',
    area: 'testing',
    query:
      'subject:"computer software, testing" OR title:"software testing" OR title:"unit testing" OR title:"test automation" OR title:"automated testing" OR title:"agile testing"',
  },
  {
    tagName: 'Test-driven development',
    area: 'testing',
    query: 'subject:"test-driven development" OR title:"test-driven" OR title:"test driven"',
  },
  {
    tagName: 'Algorithms',
    area: 'algorithms',
    query: 'subject:"computer algorithms" OR title:algorithms',
  },
  {
    tagName: 'Data structures',
    area: 'algorithms',
    query: 'subject:"data structures (computer science)"',
  },
  {
    tagName: 'Operating systems',
    area: 'algorithms',
    query: 'subject:"operating systems (computers)"',
  },
  {
    tagName: 'Computer networks',
    area: 'algorithms',
    query:
      'title:"computer networks" OR title:"computer networking" OR title:"tcp/ip" OR title:"network programming" OR title:"data communications"',
  },
  { tagName: 'Artificial intelligence', area: 'ai', query: 'title:"artificial intelligence"' },
  { tagName: 'Machine learning', area: 'ai', query: 'subject:"machine learning"' },
  {
    tagName: 'Deep learning',
    area: 'ai',
    query: 'title:"deep learning" OR subject:"neural networks (computer science)"',
  },
  {
    tagName: 'Data science',
    area: 'ai',
    query: 'title:"data science" OR title:"data mining" OR title:pandas',
  },
];

/**
 * Added to every topic's query. A title search alone finds novels and plays as well, e.g. "react"
 * or "typescript", the word for a typed manuscript, so a book has to be about computing too.
 */
const ONLY_COMPUTING_BOOKS_FILTER =
  '(subject:computer* OR subject:programming OR subject:software OR subject:internet OR subject:web* OR subject:database* OR subject:data* OR ddc:00* OR lcc:QA*) -subject:fiction language:eng';

/** The most works a topic gives, and the readers on Open Library a work needs to be one of them. */
const WORKS_PER_TOPIC = 100;
const MIN_READERS = 3;


const FIELDS = 'key,title,author_name,first_publish_year,cover_i,readinglog_count';

/** Open Library asks clients to name themselves, and not to send their requests in bursts. */
const USER_AGENT = 'LibraryCommunity/0.1 (book catalog seed)';
const PAUSE_MS = 1000;

const found: TopicWorks[] = [];
for (const topic of TOPICS) {
  const url = new URL('https://openlibrary.org/search.json');
  url.searchParams.set('q', `(${topic.query}) AND ${ONLY_COMPUTING_BOOKS_FILTER}`);
  url.searchParams.set('sort', 'readinglog');
  url.searchParams.set('fields', FIELDS);
  url.searchParams.set('limit', String(WORKS_PER_TOPIC));

  const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  if (!response.ok) {
    throw new Error(`Could not search the topic "${topic.tagName}": HTTP ${response.status}`);
  }

  const page = searchPageSchema.parse(await response.json());
  found.push({ topic, works: page.docs });
  logger.info('[seed] searched a topic on Open Library', {
    topic: topic.tagName,
    works: page.docs.length,
  });
  await sleep(PAUSE_MS);
}

const excludedKeys = new Set(Object.keys(EXCLUDED_BOOKS));
const books = collectBooks(found, { minReaders: MIN_READERS, excludedKeys });
fs.writeFileSync(OUT_FILE, renderBooks(books));
logger.info('[seed] wrote the books', {
  file: 'src/db/generated/open-library-books.generated.json',
  books: books.length,
});

/** One book a line, so that a diff shows each book that changed. */
function renderBooks(list: SeedBook[]): string {
  const lines = list.map((book) => `  ${JSON.stringify(book)}`);
  return `[\n${lines.join(',\n')}\n]\n`;
}
