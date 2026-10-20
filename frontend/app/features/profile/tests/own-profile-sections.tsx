import { useState } from 'react';
import type { Profile } from '~/api/generated';
import type { ProfileSectionName, ProfileState } from '../profile.hook';
import { ProfileSections } from '../profile-sections';

export function profileWith(sections: Partial<Pick<Profile, ProfileSectionName>>): Profile {
  return {
    user: { id: 1, name: 'ivan' },
    email: null,
    bio: '',
    avatar: null,
    cover: null,
    interests: [],
    socialLinks: { linkedin: null, x: null },
    followedAuthors: [],
    followerCount: 0,
    followingCount: 0,
    followedByMe: false,
    postCount: 0,
    likeCount: 0,
    ...sections,
  };
}

/** The sections of the user's own profile, keeping what the API stored, as on the profile page. */
export function OwnProfileSections({ profile }: { profile: Profile }) {
  const [shownProfile, setShownProfile] = useState(profile);
  const profileState: ProfileState = { status: 'loaded', profile: shownProfile };

  return <ProfileSections profileState={profileState} onSaved={keepSection} />;

  function keepSection<K extends ProfileSectionName>(section: K, saved: Profile[K]) {
    setShownProfile((current) => ({ ...current, [section]: saved }));
  }
}
