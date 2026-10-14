import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import type { Profile } from '~/api/generated';
import { ProfileOverview } from '../profile-overview';
import { profileWith } from './own-profile-sections';

afterEach(cleanup);

function renderLoadedProfile(profile: Profile) {
  render(<ProfileOverview name="ivan" profileState={{ status: 'loaded', profile }} />);
  return screen.getByRole('region', { name: 'ivan' });
}

describe('ProfileOverview', () => {
  test('shows the name as the heading and as the handle', () => {
    render(<ProfileOverview name="ivan" profileState={{ status: 'loading' }} />);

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

  test('shows the error when the profile fails to load', () => {
    const message = "Can't reach the server. Check your connection.";

    render(<ProfileOverview name="ivan" profileState={{ status: 'failed', message }} />);

    expect(screen.getByRole('alert').textContent).toBe(message);
  });

  test.todo('shows whether the user is verified');
  test.todo('shows whether the user is online');
  test.todo("shows the user's bio");
  test.todo("shows the user's posts, following, followers and total views");
});
