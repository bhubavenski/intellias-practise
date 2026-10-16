import type { ProfileStat } from './profile-stats';

/**
 * What the profile page shows that the API has nothing for yet: the reference design's own content,
 * kept here so that it's easy to replace with the user's.
 */
export const PROFILE_PLACEHOLDERS = {
  bannerCaption: 'Product Designer',
  bio: 'I’m Paul Wilson, a product-focused UI/UX designer who blends user research, interaction design, and visual craft to build intuitive web and mobile experiences.',
  location: 'San Francisco, CA',
  availability: 'Open to opportunities',
  website: 'paulwilson.com',
  stats: [
    { label: 'Posts', value: '562' },
    { label: 'Following', value: '311' },
    { label: 'Followers', value: '92K' },
    { label: 'Total Views', value: '3.8M' },
  ] satisfies ProfileStat[],
};
