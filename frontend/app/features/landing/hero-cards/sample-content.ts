import { ChartBarIcon, LightBulbIcon, WrenchIcon } from '@heroicons/react/24/outline';
import type { Meetup } from './meetup-card';
import type { ProgramBook } from './program-card';
import type { Rating } from './ratings-card';

export const SAMPLE_NOTE = 'Write your own notes and interpretations for every chapter you read.';

export const SAMPLE_MEETUP: Meetup = {
  kind: 'Study circle',
  book: 'Clean Architecture',
  details: 'Chapters 1–5, in person',
  time: '18:30 – 20:00',
  day: '24',
  month: 'OCT',
};

export const SAMPLE_PROGRAM: ProgramBook[] = [
  { title: 'Clean Architecture', due: 'Oct 20', progress: 60, readers: ['M', 'I'] },
  { title: 'Refactoring', due: 'Nov 3', progress: 35, readers: ['A', 'D'] },
];

export const SAMPLE_RATINGS: Rating[] = [
  { label: 'Difficulty', value: '4.2', icon: ChartBarIcon, tilt: '-rotate-6' },
  { label: 'Practical', value: '4.8', icon: WrenchIcon, tilt: '-translate-y-2 rotate-2' },
  { label: 'Clarity', value: '3.9', icon: LightBulbIcon, tilt: 'rotate-6' },
];
