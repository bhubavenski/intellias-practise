import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { Profile } from '~/api/generated';
import type { ProfileState } from '../profile.hook';
import { ProfileOverview } from '../profile-overview';
import { profileWith } from './own-profile-sections';

afterEach(cleanup);

function renderOverview(profileState: ProfileState) {
  render(<ProfileOverview name="ivan" profileState={profileState} onAvatarSaved={vi.fn()} />);
}

function renderLoadedProfile(profile: Profile) {
  renderOverview({ status: 'loaded', profile });
  return screen.getByRole('region', { name: 'ivan' });
}

describe('ProfileOverview', () => {
  test('shows the name as the heading and as the handle', () => {
    renderOverview({ status: 'loading' });

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('ivan');
    screen.getByText('@ivan');
  });

  test('shows the interests in their order, between dots', () => {
    const law = { id: 1, name: 'Law' };
    const ethics = { id: 2, name: 'Ethics' };

    const card = renderLoadedProfile(profileWith({ interests: [law, ethics] }));

    within(card).getByText('Law · Ethics');
  });

  test('links to the profiles that the user has on other platforms, opening them in a new tab', () => {
    const card = renderLoadedProfile(
      profileWith({ socialLinks: { linkedin: null, x: 'https://x.com/ivan_petrov' } })
    );

    const x = within(card).getByRole('link', { name: 'X' });
    expect(x.getAttribute('href')).toBe('https://x.com/ivan_petrov');
    expect(x.getAttribute('target')).toBe('_blank');
    expect(x.getAttribute('rel')).toBe('noopener noreferrer');
    expect(within(card).queryByRole('link', { name: 'LinkedIn' })).toBeNull();
  });

  test('puts X before LinkedIn when the user has both', () => {
    const card = renderLoadedProfile(
      profileWith({
        socialLinks: {
          linkedin: 'https://www.linkedin.com/in/ivan-petrov',
          x: 'https://x.com/ivan_petrov',
        },
      })
    );

    const names = within(card)
      .getAllByRole('link')
      .map((link) => link.getAttribute('aria-label'));
    expect(names).toEqual(['X', 'LinkedIn']);
  });

  test('shows the error when the profile fails to load', () => {
    const message = "Can't reach the server. Check your connection.";

    renderOverview({ status: 'failed', message });

    expect(screen.getByRole('alert').textContent).toBe(message);
  });

  test.todo('shows whether the user is verified');
  test.todo('shows whether the user is online');
  test.todo("shows the user's bio");
  test.todo('shows where the user lives, whether they are open to work, and their website');
  test.todo("shows the user's posts, following, followers and total views");
  test.todo('follows the user on Follow');
  test.todo('opens a conversation with the user on Message');
  test.todo('adds the user as a friend on Add friend');
});
