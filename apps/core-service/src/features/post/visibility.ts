export const VISIBILITIES = ['public', 'followers', 'private'] as const;

export type Visibility = (typeof VISIBILITIES)[number];
