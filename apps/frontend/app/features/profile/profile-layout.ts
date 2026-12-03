export const PROFILE_FONT = {
  rel: 'stylesheet',
  href: 'https://fonts.googleapis.com/css2?family=Gantari:wght@400..700&display=swap',
};

/** The shapes of the profile page that its loading skeleton draws too. */
export const BANNER_SHAPE = 'h-36 rounded-t-[22px] sm:h-[245px] sm:rounded-t-4xl';
export const PANEL = 'mt-2 rounded-[22px] bg-white px-4 pb-4 sm:rounded-4xl sm:px-5 sm:pb-5';
/**
 * Who the user is on the left and the tabs on the right, from xl; one under the other below it.
 * Each column is a container, and what's in it sizes itself by the column's width (`@xl:` and up).
 */
export const COLUMNS = 'xl:grid xl:grid-cols-2 xl:gap-10';
export const COLUMN = '@container min-w-0';
export const TABS_COLUMN = `${COLUMN} mt-6 xl:mt-0 xl:pt-2`;
export const AVATAR_SIZE = 'size-24 @xl:size-30';
/** Half over the banner on a phone, more than half in a wider column. */
export const AVATAR_PLACE = '-mt-12 @xl:-mt-16 @xl:ml-3';
