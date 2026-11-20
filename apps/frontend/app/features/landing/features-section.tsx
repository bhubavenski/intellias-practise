import {
  BuildingOffice2Icon,
  ChartBarIcon,
  PencilSquareIcon,
  UsersIcon,
} from '@heroicons/react/24/outline';

const FEATURES = [
  {
    id: 'notes',
    icon: PencilSquareIcon,
    title: 'A library of your notes',
    text: 'Turn every book into a series of your own interpretations, organized by series and book. Keep them private or share them.',
  },
  {
    id: 'study-circles',
    icon: UsersIcon,
    title: 'Study circles',
    text: 'Pick a topic and its materials, prepare for a month, then meet in person to discuss it.',
  },
  {
    id: 'ratings',
    icon: ChartBarIcon,
    title: 'Ratings beyond likes',
    text: 'Rate difficulty, practical value and clarity, so the next reader knows what a book asks of them.',
  },
  {
    id: 'teams',
    icon: BuildingOffice2Icon,
    title: 'Reading programs for teams',
    text: 'Universities and companies set books with deadlines, and every book gets its own discussion.',
  },
];

export function FeaturesSection() {
  return (
    <section
      id="features"
      aria-labelledby="features-title"
      className="mx-auto max-w-7xl scroll-mt-16 px-6 py-24"
    >
      <h2 id="features-title" className="max-w-2xl text-4xl leading-tight tracking-tight sm:text-5xl">
        Reading that leads <span className="text-neutral-400">somewhere</span>
      </h2>
      <p className="mt-5 max-w-xl text-ink-700">
        What you learn from a book shouldn't end with the last page. Keep it, rate it, and talk it
        through with people who read the same thing.
      </p>

      <ul className="mt-14 grid gap-4 md:grid-cols-2">
        {FEATURES.map(({ id, icon: FeatureIcon, title, text }) => (
          <li
            key={id}
            id={id}
            className="scroll-mt-24 rounded-3xl border border-line bg-canvas p-8"
          >
            <span className="grid size-12 place-items-center rounded-2xl bg-white text-ink-950 shadow-tile">
              <FeatureIcon className="size-6" />
            </span>
            <h3 className="mt-6 text-xl font-medium text-ink-950">{title}</h3>
            <p className="mt-2 text-ink-700">{text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
