import {
  FolderIcon,
  HeartIcon,
  PhotoIcon,
  SparklesIcon,
} from '@heroicons/react/24/outline';
import type { ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { EmptyState } from '~/components/ui/empty-state';
import { tabId, tabPanelId, Tabs, type TabItem } from '~/components/ui/tabs';
import { ProfilePosts } from './profile-posts';
import { ProfileSettings, type ProfileSettingsProps } from './profile-settings';

type ProfileTab =
  | 'posts'
  | 'media'
  | 'projects'
  | 'highlights'
  | 'likes'
  | 'settings';

type EmptyTab = { icon: ReactNode; title: string; text: string };

const TABS: TabItem<ProfileTab>[] = [
  { id: 'posts', label: 'Posts' },
  { id: 'media', label: 'Media' },
  { id: 'projects', label: 'Projects' },
  { id: 'highlights', label: 'Highlights' },
  { id: 'likes', label: 'Likes' },
  { id: 'settings', label: 'Settings' },
];

const EMPTY_TABS: Record<
  Exclude<ProfileTab, 'posts' | 'settings'>,
  EmptyTab
> = {
  media: {
    icon: <PhotoIcon />,
    title: 'No media yet',
    text: 'The photos and videos you share will show here.',
  },
  projects: {
    icon: <FolderIcon />,
    title: 'No projects yet',
    text: 'The projects you add will show here.',
  },
  highlights: {
    icon: <SparklesIcon />,
    title: 'No highlights yet',
    text: 'The posts you highlight will show here.',
  },
  likes: {
    icon: <HeartIcon />,
    title: 'No likes yet',
    text: 'The posts you like will show here.',
  },
};

type ProfileTabsProps = ProfileSettingsProps & { userId: number };

/** The content of the user's own profile, a tab at a time. The URL's `?tab=` keeps the open tab. */
export function ProfileTabs({ userId, profileState, onSaved }: ProfileTabsProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = toProfileTab(searchParams.get('tab'));
  const isPosts = activeTab === 'posts';
  const isSettings = activeTab === 'settings';
  const emptyTab = isPosts || isSettings ? undefined : EMPTY_TABS[activeTab];

  return (
    <div>
      <Tabs
        label="Profile"
        variant="underline"
        items={TABS}
        value={activeTab}
        onChange={showTab}
        className="justify-between"
      />
      <div
        role="tabpanel"
        id={tabPanelId(activeTab)}
        aria-labelledby={tabId(activeTab)}
        className="mt-5"
      >
        {emptyTab && (
          <EmptyState icon={emptyTab.icon} title={emptyTab.title}>
            {emptyTab.text}
          </EmptyState>
        )}
        {isPosts && <ProfilePosts userId={userId} />}
        {isSettings && (
          <ProfileSettings profileState={profileState} onSaved={onSaved} />
        )}
      </div>
    </div>
  );

  function showTab(tab: ProfileTab) {
    setSearchParams({ tab }, { replace: true, preventScrollReset: true });
  }
}

function toProfileTab(value: string | null): ProfileTab {
  return TABS.find((tab) => tab.id === value)?.id ?? 'posts';
}
