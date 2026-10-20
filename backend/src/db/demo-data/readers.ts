/** Every demo reader signs in with it. */
export const DEMO_PASSWORD = 'library-demo';

export type DemoReader = {
  name: string;
  email: string;
  emailIsPublic: boolean;
  /** Up to 400 characters, as PUT /me/bio takes it. */
  bio: string;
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
    bio: 'Backend developer who writes Java by day and reads about clean code by night. Uncle Bob and Kent Beck changed how I name things and test them, and I keep going back to their books when a codebase starts to fight me.',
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
    bio: 'Product manager with a degree in psychology. I read about how people decide, and try to bring that into the products I help design. Kahneman is my favourite author; I also review books on React and CSS, since I work close to the frontend team.',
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
    bio: 'I teach algorithms at a university and still find new things in CLRS. My shelf is half mathematics and half data structures, with a little Python for the exercises I give my students.',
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
    bio: 'Data analyst at a bank, with a soft spot for economics. I read Adam Smith and Keynes next to books on SQL and data science, and like to see where the old ideas still hold.',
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
    bio: 'Engineering manager of three teams. I read Drucker, books on leadership and anything that helps a team ship without burning out. I review the ones I\'d give to a new lead.',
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
    bio: 'Security engineer who reads philosophy and history to rest from cryptography. I like books that explain why things are the way they are, whether it\'s a cipher or an empire.',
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
    bio: 'Frontend developer, mostly React and TypeScript. I read to understand JavaScript a level deeper than the framework of the year.',
    socialLinks: {},
    interests: ['JavaScript', 'TypeScript', 'React'],
    followedAuthorKeys: [],
    followedReaders: ['ivan', 'elena'],
  },
  {
    name: 'stefan',
    email: 'stefan@demo.library-community.test',
    emailIsPublic: false,
    bio: 'Java developer moving a monolith to microservices, one service at a time. I read about Spring and distributed systems, and write down what worked for us.',
    socialLinks: {},
    interests: ['Java', 'Spring', 'Microservices'],
    followedAuthorKeys: [],
    followedReaders: ['ivan'],
  },
  {
    name: 'viktoria',
    email: 'viktoria@demo.library-community.test',
    emailIsPublic: false,
    bio: 'Data scientist working with Python every day. I read about machine learning, and about the statistics underneath it that the tutorials skip.',
    socialLinks: {},
    interests: ['Python', 'Data science', 'Machine learning'],
    followedAuthorKeys: [],
    followedReaders: ['maria', 'desislava'],
  },
  {
    name: 'kalina',
    email: 'kalina@demo.library-community.test',
    emailIsPublic: false,
    bio: 'Penetration tester and Linux fan. I read books on ethical hacking and share the ones that teach how systems break, not only which tool to run.',
    socialLinks: {},
    interests: ['Security', 'Ethical hacking', 'Linux'],
    followedAuthorKeys: [],
    followedReaders: ['elena'],
  },
  {
    name: 'martin',
    email: 'martin@demo.library-community.test',
    emailIsPublic: false,
    bio: 'C++ developer who works close to the operating system. I like old, thick books on algorithms and OS design, and I read them with a pencil.',
    socialLinks: {},
    interests: ['C++', 'Algorithms', 'Operating systems'],
    followedAuthorKeys: [],
    followedReaders: ['georgi', 'nikola'],
  },
  {
    name: 'radoslav',
    email: 'radoslav@demo.library-community.test',
    emailIsPublic: false,
    bio: 'DevOps engineer keeping clusters running. I read about Docker, Kubernetes and the culture around them, and review the books that helped me sleep through the night.',
    socialLinks: {},
    interests: ['Docker', 'Kubernetes', 'DevOps'],
    followedAuthorKeys: [],
    followedReaders: ['ivan', 'nikola'],
  },
  {
    name: 'yana',
    email: 'yana@demo.library-community.test',
    emailIsPublic: false,
    bio: 'Mobile developer, Android with Kotlin and now some Flutter. I read to keep up with a platform that changes every year.',
    socialLinks: {},
    interests: ['Android', 'Kotlin', 'Flutter'],
    followedAuthorKeys: [],
    followedReaders: ['maria'],
  },
  {
    name: 'boris',
    email: 'boris@demo.library-community.test',
    emailIsPublic: false,
    bio: 'Database developer. PostgreSQL first, MySQL when I have to. I read about query planning and data modelling, and I like books with real schemas in them.',
    socialLinks: {},
    interests: ['SQL', 'PostgreSQL', 'MySQL'],
    followedAuthorKeys: [],
    followedReaders: ['ivan', 'georgi'],
  },
  {
    name: 'hristo',
    email: 'hristo@demo.library-community.test',
    emailIsPublic: false,
    bio: 'Backend developer learning Go and Rust, and reading about computer networks to understand what happens between the services I write.',
    socialLinks: {},
    interests: ['Go', 'Rust', 'Computer networks'],
    followedAuthorKeys: [],
    followedReaders: ['nikola'],
  },
  {
    name: 'vesela',
    email: 'vesela@demo.library-community.test',
    emailIsPublic: false,
    bio: 'QA engineer turned developer. I read about testing, TDD and agile, and look for the books that make tests a design tool rather than a chore.',
    socialLinks: {},
    interests: ['Testing', 'Test-driven development', 'Agile'],
    followedAuthorKeys: [],
    followedReaders: ['desislava', 'elena'],
  },
];
