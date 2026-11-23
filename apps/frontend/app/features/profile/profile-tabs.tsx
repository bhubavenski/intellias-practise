import { useSearchParams } from 'react-router';
import { tabId, tabPanelId, Tabs, type TabItem } from '~/components/ui/tabs';
import { ProfileAbout } from './profile-about';
import { ProfilePosts } from './profile-posts';
import { ProfileSettings, type ProfileSettingsProps } from './profile-settings';
import type { ProfileState } from './profile.hook';

const READER_TABS: TabItem<ProfileTab>[] = [
  { id: 'posts', label: 'Posts' },
  { id: 'about', label: 'About' },
];

const OWN_TABS: TabItem<ProfileTab>[] = [...READER_TABS, { id: 'settings', label: 'Settings' }];

/** The content of a profile, a tab at a time. The URL's `?tab=` keeps the open tab. */
export function ProfileTabs({ userId, profileState, onSaved }: ProfileTabsProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabs = onSaved ? OWN_TABS : READER_TABS;
  const activeTab = toProfileTab(searchParams.get('tab'));
  const isPosts = activeTab === 'posts';
  const isAbout = activeTab === 'about';
  const isSettings = activeTab === 'settings';
  const noPostsText = onSaved
    ? 'The posts you write will show here.'
    : 'The posts this reader writes will show here.';

  return (
    <div>
      <Tabs label="Profile" variant="underline" items={tabs} value={activeTab} onChange={showTab} />
      <div
        role="tabpanel"
        id={tabPanelId(activeTab)}
        aria-labelledby={tabId(activeTab)}
        className="mt-5"
      >
        {isPosts && (
          <ProfilePosts userId={userId} noPostsText={noPostsText} isOwnProfile={!!onSaved} />
        )}
        {isAbout && <ProfileAbout profileState={profileState} />}
        {isSettings && onSaved && <ProfileSettings profileState={profileState} onSaved={onSaved} />}
      </div>
    </div>
  );

  function showTab(tab: ProfileTab) {
    setSearchParams({ tab }, { replace: true, preventScrollReset: true });
  }

  function toProfileTab(value: string | null): ProfileTab {
    return tabs.find((tab) => tab.id === value)?.id ?? 'posts';
  }
}

type ProfileTab = 'posts' | 'about' | 'settings';

type ProfileTabsProps = {
  userId: number;
  profileState: ProfileState;
  /** Adds the Settings tab, as on the user's own profile. */
  onSaved?: ProfileSettingsProps['onSaved'];
};
