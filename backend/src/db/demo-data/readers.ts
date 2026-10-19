/** Every demo reader signs in with it. */
export const DEMO_PASSWORD = 'library-demo';

export type DemoReader = {
  name: string;
  email: string;
  emailIsPublic: boolean;
  socialLinks: { linkedin?: string; x?: string };
  /** Names of tags from the tags seed, in the order the profile shows them. */
  interests: string[];
  /** Open Library keys of authors from the authors seed. */
  followedAuthorKeys: string[];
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
    interests: ['Software engineering', 'Testing', 'Software architecture'],
    // Robert C. Martin, Kent Beck
    followedAuthorKeys: ['OL2653686A', 'OL235459A'],
  },
  {
    name: 'maria',
    email: 'maria@demo.library-community.test',
    emailIsPublic: false,
    socialLinks: { linkedin: 'https://www.linkedin.com/in/maria-ivanova' },
    interests: ['Psychology', 'Product management', 'Design'],
    // Daniel Kahneman
    followedAuthorKeys: ['OL2066695A'],
  },
  {
    name: 'elena',
    email: 'elena@demo.library-community.test',
    emailIsPublic: false,
    socialLinks: { x: 'https://x.com/elena_reads' },
    interests: ['Mathematics', 'Algorithms', 'Computer science'],
    // Thomas H. Cormen, Carl B. Boyer
    followedAuthorKeys: ['OL1004780A', 'OL1002912A'],
  },
  {
    name: 'georgi',
    email: 'georgi@demo.library-community.test',
    emailIsPublic: true,
    socialLinks: {},
    interests: ['Economics', 'Finance', 'Entrepreneurship'],
    // Adam Smith, John Maynard Keynes
    followedAuthorKeys: ['OL39302A', 'OL33956A'],
  },
  {
    name: 'nikola',
    email: 'nikola@demo.library-community.test',
    emailIsPublic: false,
    socialLinks: { linkedin: 'https://www.linkedin.com/in/nikola-georgiev' },
    interests: ['Management', 'Leadership', 'Productivity'],
    // Peter F. Drucker
    followedAuthorKeys: ['OL4345625A'],
  },
  {
    name: 'desislava',
    email: 'desislava@demo.library-community.test',
    emailIsPublic: false,
    socialLinks: {},
    interests: ['Philosophy', 'History', 'Classics'],
    // Sigmund Freud
    followedAuthorKeys: ['OL108452A'],
  },
];
