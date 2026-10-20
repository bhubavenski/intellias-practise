/** Every demo reader signs in with it. */
export const DEMO_PASSWORD = 'library-demo';

export type DemoReader = {
  name: string;
  email: string;
  emailIsPublic: boolean;
  socialLinks: { linkedin?: string; x?: string };
  /** Names of tags from the tags and the books seeds, in the order the profile shows them. */
  interests: string[];
  /** Open Library keys of authors from the authors seed. */
  followedAuthorKeys: string[];
  /** Names of other demo readers. */
  followedReaders: string[];
};

export const DEMO_READERS: DemoReader[] = [
  {
    name: 'ivan',
    email: 'ivan@demo.library-community.test',
    emailIsPublic: true,
    socialLinks: {
      linkedin: 'https://www.linkedin.com/in/ivan-petrov',
      x: 'https://x.com/ivan_petrov',
    },
    interests: ['Software engineering', 'Testing', 'Software architecture', 'Clean code', 'Java'],
    // Robert C. Martin, Kent Beck
    followedAuthorKeys: ['OL2653686A', 'OL235459A'],
    followedReaders: ['maria', 'elena', 'georgi', 'nikola'],
  },
  {
    name: 'maria',
    email: 'maria@demo.library-community.test',
    emailIsPublic: false,
    socialLinks: { linkedin: 'https://www.linkedin.com/in/maria-ivanova' },
    interests: ['Psychology', 'Product management', 'Design', 'React', 'CSS'],
    // Daniel Kahneman
    followedAuthorKeys: ['OL2066695A'],
    followedReaders: ['ivan', 'desislava', 'nikola'],
  },
  {
    name: 'elena',
    email: 'elena@demo.library-community.test',
    emailIsPublic: false,
    socialLinks: { x: 'https://x.com/elena_reads' },
    interests: ['Mathematics', 'Algorithms', 'Computer science', 'Data structures', 'Python'],
    // Thomas H. Cormen, Carl B. Boyer
    followedAuthorKeys: ['OL1004780A', 'OL1002912A'],
    followedReaders: ['ivan', 'georgi'],
  },
  {
    name: 'georgi',
    email: 'georgi@demo.library-community.test',
    emailIsPublic: true,
    socialLinks: {},
    interests: ['Economics', 'Finance', 'Entrepreneurship', 'Data science', 'SQL'],
    // Adam Smith, John Maynard Keynes
    followedAuthorKeys: ['OL39302A', 'OL33956A'],
    followedReaders: ['elena', 'nikola', 'desislava'],
  },
  {
    name: 'nikola',
    email: 'nikola@demo.library-community.test',
    emailIsPublic: false,
    socialLinks: { linkedin: 'https://www.linkedin.com/in/nikola-georgiev' },
    interests: ['Management', 'Leadership', 'Productivity', 'Agile', 'DevOps'],
    // Peter F. Drucker
    followedAuthorKeys: ['OL4345625A'],
    followedReaders: ['maria', 'georgi'],
  },
  {
    name: 'desislava',
    email: 'desislava@demo.library-community.test',
    emailIsPublic: false,
    socialLinks: {},
    interests: ['Philosophy', 'History', 'Classics', 'Security', 'Cryptography'],
    // Sigmund Freud
    followedAuthorKeys: ['OL108452A'],
    followedReaders: ['maria', 'ivan'],
  },
  {
    name: 'petar',
    email: 'petar@demo.library-community.test',
    emailIsPublic: false,
    socialLinks: {},
    interests: ['JavaScript', 'TypeScript', 'React'],
    followedAuthorKeys: [],
    followedReaders: ['ivan', 'elena'],
  },
  {
    name: 'stefan',
    email: 'stefan@demo.library-community.test',
    emailIsPublic: false,
    socialLinks: {},
    interests: ['Java', 'Spring', 'Microservices'],
    followedAuthorKeys: [],
    followedReaders: ['ivan'],
  },
  {
    name: 'viktoria',
    email: 'viktoria@demo.library-community.test',
    emailIsPublic: false,
    socialLinks: {},
    interests: ['Python', 'Data science', 'Machine learning'],
    followedAuthorKeys: [],
    followedReaders: ['maria', 'desislava'],
  },
  {
    name: 'kalina',
    email: 'kalina@demo.library-community.test',
    emailIsPublic: false,
    socialLinks: {},
    interests: ['Security', 'Ethical hacking', 'Linux'],
    followedAuthorKeys: [],
    followedReaders: ['elena'],
  },
  {
    name: 'martin',
    email: 'martin@demo.library-community.test',
    emailIsPublic: false,
    socialLinks: {},
    interests: ['C++', 'Algorithms', 'Operating systems'],
    followedAuthorKeys: [],
    followedReaders: ['georgi', 'nikola'],
  },
  {
    name: 'radoslav',
    email: 'radoslav@demo.library-community.test',
    emailIsPublic: false,
    socialLinks: {},
    interests: ['Docker', 'Kubernetes', 'DevOps'],
    followedAuthorKeys: [],
    followedReaders: ['ivan', 'nikola'],
  },
  {
    name: 'yana',
    email: 'yana@demo.library-community.test',
    emailIsPublic: false,
    socialLinks: {},
    interests: ['Android', 'Kotlin', 'Flutter'],
    followedAuthorKeys: [],
    followedReaders: ['maria'],
  },
  {
    name: 'boris',
    email: 'boris@demo.library-community.test',
    emailIsPublic: false,
    socialLinks: {},
    interests: ['SQL', 'PostgreSQL', 'MySQL'],
    followedAuthorKeys: [],
    followedReaders: ['ivan', 'georgi'],
  },
  {
    name: 'hristo',
    email: 'hristo@demo.library-community.test',
    emailIsPublic: false,
    socialLinks: {},
    interests: ['Go', 'Rust', 'Computer networks'],
    followedAuthorKeys: [],
    followedReaders: ['nikola'],
  },
  {
    name: 'vesela',
    email: 'vesela@demo.library-community.test',
    emailIsPublic: false,
    socialLinks: {},
    interests: ['Testing', 'Test-driven development', 'Agile'],
    followedAuthorKeys: [],
    followedReaders: ['desislava', 'elena'],
  },
];
