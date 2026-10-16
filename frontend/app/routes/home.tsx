import { Navbar } from '~/components/navbar';
import { FeaturesSection } from '~/features/landing/features-section';
import { Hero } from '~/features/landing/hero';
import type { Route } from './+types/home';

export const meta: Route.MetaFunction = () => [
  { title: 'Library Community' },
  {
    name: 'description',
    content:
      'A social network for people who read to learn: share opinions on books, write your own notes, and discuss them online and at meetups.',
  },
];

export const links: Route.LinksFunction = () => [
  {
    rel: 'stylesheet',
    href: 'https://fonts.googleapis.com/css2?family=Caveat:wght@500&display=swap',
  },
];

export default function Home() {
  return (
    <div className="mx-2 min-h-screen bg-white font-display text-ink-950 sm:mx-3">
      <Navbar />
      <main>
        <Hero />
        <FeaturesSection />
      </main>
    </div>
  );
}
