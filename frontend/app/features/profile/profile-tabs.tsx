import {
  DocumentTextIcon,
  HeartIcon,
  PhotoIcon,
  VideoCameraIcon,
} from '@heroicons/react/24/outline';
import type { ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { EmptyState } from '~/components/ui/empty-state';
import { tabId, tabPanelId, Tabs, type TabItem } from '~/components/ui/tabs';
import { ProfileActions } from './profile-actions';
import { ProfileSettings, type ProfileSettingsProps } from './profile-settings';

type ProfileTab = 'posts' | 'photos' | 'videos' | 'likes' | 'settings';

type EmptyTab = { icon: ReactNode; title: string; text: string };

const TABS: TabItem<ProfileTab>[] = [
  { id: 'posts', label: 'Posts' },
  { id: 'photos', label: 'Photos' },
  { id: 'videos', label: 'Videos' },
  { id: 'likes', label: 'Likes' },
  { id: 'settings', label: 'Settings' },
];

const EMPTY_TABS: Record<Exclude<ProfileTab, 'settings'>, EmptyTab> = {
  posts: {
    icon: <DocumentTextIcon className="size-8" />,
    title: 'No posts yet',
    text: 'Your posts will show here.',
  },
  photos: {
    icon: <PhotoIcon className="size-8" />,
    title: 'No photos yet',
    text: 'The photos you share will show here.',
  },
  videos: {
    icon: <VideoCameraIcon className="size-8" />,
    title: 'No videos yet',
    text: 'The videos you share will show here.',
  },
  likes: {
    icon: <HeartIcon className="size-8" />,
    title: 'No likes yet',
    text: 'The posts you like will show here.',
  },
};

/**
 * The content of the user's own profile, a tab at a time, with the actions on the profile beside
 * the tabs. The URL's `?tab=` keeps the open tab.
 */
export function ProfileTabs({ profileState, onSaved }: ProfileSettingsProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = toProfileTab(searchParams.get('tab'));
  const isSettings = activeTab === 'settings';
  const emptyTab = isSettings ? undefined : EMPTY_TABS[activeTab];

  return (
    <div>
      <div className="flex flex-wrap items-center gap-y-4 border-b-[1.5px] border-gray-200">
        <div className="w-full lg:order-last lg:ml-auto lg:w-auto">
          <ProfileActions />
        </div>
        <Tabs
          label="Profile"
          variant="underline"
          items={TABS}
          value={activeTab}
          onChange={showTab}
        />
      </div>
      <div
        role="tabpanel"
        id={tabPanelId(activeTab)}
        aria-labelledby={tabId(activeTab)}
        className="mt-6"
      >
        {isSettings && <ProfileSettings profileState={profileState} onSaved={onSaved} />}
        {emptyTab && (
          <EmptyState icon={emptyTab.icon} title={emptyTab.title}>
            {emptyTab.text}
          </EmptyState>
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
