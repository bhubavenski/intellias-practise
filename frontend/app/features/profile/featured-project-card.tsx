import { ArrowUpRightIcon, StarIcon } from '@heroicons/react/24/outline';
import type { ReactNode } from 'react';

export type FeaturedProject = { title: string; description: string; picture: ReactNode };

/** The project that the user puts first, with its picture and a button that opens it. */
export function FeaturedProjectCard({ title, description, picture }: FeaturedProject) {
  return (
    <article className="grid gap-4 rounded-3xl bg-profile-featured p-4 @xl:grid-cols-[auto_1fr] @xl:gap-x-6 @4xl:grid-cols-[auto_1fr_auto] @4xl:items-center">
      <div className="justify-self-center [zoom:0.75] @xl:row-span-2 @4xl:row-span-1">{picture}</div>
      <div className="min-w-0 @xl:self-end @4xl:self-auto">
        <p className="inline-flex h-7 items-center gap-1 rounded-full border-[1.5px] border-white px-2.5 text-xs">
          <StarIcon className="size-3.5" />
          Featured
        </p>
        <h2 className="mt-2.5 text-lg leading-7 font-medium text-black">{title}</h2>
        <p className="mt-1 max-w-xl text-sm leading-6 text-neutral-700">{description}</p>
      </div>
      <button
        type="button"
        className="flex h-10 cursor-pointer items-center gap-2 justify-self-start rounded-full bg-white px-4 text-sm font-medium shadow-profile-button transition hover:bg-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black @xl:col-start-2 @xl:self-start @4xl:col-start-3 @4xl:row-start-1 @4xl:self-center"
      >
        View Project
        <ArrowUpRightIcon className="size-4 stroke-2" />
      </button>
    </article>
  );
}
