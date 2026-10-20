import type { Book, BookArea } from '~/api/generated';

export type AreaPreview = { area: BookArea; book: Book };

export const SAMPLE_RECOMMENDED_BOOKS: Book[] = [
  {
    openLibraryKey: 'OL17618370W',
    title: 'Clean Code',
    authorNames: ['Robert C. Martin'],
    firstPublishYear: 2008,
    coverUrl: coverUrlOf(8065615),
    area: 'architecture',
  },
  {
    openLibraryKey: 'OL18146365W',
    title: 'Refactoring',
    authorNames: ['Martin Fowler'],
    firstPublishYear: 2018,
    coverUrl: coverUrlOf(8507565),
    area: 'architecture',
  },
  {
    openLibraryKey: 'OL19542950W',
    title: 'Kubernetes in Action',
    authorNames: ['Marko Luksa'],
    firstPublishYear: 2017,
    coverUrl: coverUrlOf(8509009),
    area: 'devops',
  },
  {
    openLibraryKey: 'OL19543288W',
    title: 'Hands-On Machine Learning with Scikit-Learn and TensorFlow',
    authorNames: ['Aurélien Géron'],
    firstPublishYear: 2017,
    coverUrl: coverUrlOf(8509535),
    area: 'ai',
  },
];

export const SAMPLE_AREA_PREVIEWS: AreaPreview[] = [
  previewOf('languages', 'OL17920482W', 'Python crash course', ['Eric Matthes'], 2015, 8245395),
  previewOf('frontend', 'OL19546300W', 'Learning React', ['Kirupa Chinnathambi'], 2016, 8512385),
  previewOf(
    'backend',
    'OL15178006W',
    'Professional Java Development with the Spring Framework',
    ['Rod Johnson'],
    2005,
    6434996
  ),
  previewOf(
    'mobile',
    'OL17202810W',
    'Android Programming',
    ['Bill Phillips', 'Chris Stewart', 'Brian Hardy', 'Kristin Marsicano'],
    2015,
    7370198
  ),
  previewOf(
    'databases',
    'OL12069540W',
    'Learning MySQL',
    ['Seyed M.M. "Saied" Tahaghoghi', 'Hugh Williams'],
    2006,
    389062
  ),
  previewOf(
    'security',
    'OL13814659W',
    "The web application hacker's handbook",
    ['Dafydd Stuttard', 'Marcus Pinto'],
    2007,
    8733893
  ),
  previewOf('devops', 'OL19541975W', 'Docker', ['Sean P. Kane', 'Karl Matthias'], 2018, 8507747),
  previewOf(
    'architecture',
    'OL19546213W',
    'Domain-Driven Design Distilled',
    ['Vaughn Vernon'],
    2016,
    8512313
  ),
  previewOf('testing', 'OL1961692W', 'Test-driven development', ['Kent Beck'], 2002, 192577),
  previewOf(
    'algorithms',
    'OL19827901W',
    'The art of computer programming',
    ['Donald Knuth'],
    1922,
    8619372
  ),
  previewOf('ai', 'OL19541947W', 'Deep Learning with Python', ['Francois Chollet'], 2017, 8507718),
];

function previewOf(
  area: BookArea,
  openLibraryKey: string,
  title: string,
  authorNames: string[],
  firstPublishYear: number,
  coverId: number
): AreaPreview {
  const coverUrl = coverUrlOf(coverId);
  return { area, book: { openLibraryKey, title, authorNames, firstPublishYear, coverUrl, area } };
}

function coverUrlOf(coverId: number) {
  return `https://covers.openlibrary.org/b/id/${coverId}-M.jpg`;
}
