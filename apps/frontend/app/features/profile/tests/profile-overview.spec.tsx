import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import type { Profile } from '~/api/generated';
import type { ProfileState } from '../profile.hook';
import { ProfileOverview } from '../profile-overview';
import { profileWith } from './own-profile-sections';

afterEach(cleanup);

function renderOverview(profileState: ProfileState) {
  render(<ProfileOverview name="ivan" profileState={profileState} avatar={null} />);
}

function renderLoadedProfile(profile: Profile) {
  renderOverview({ status: 'loaded', profile });
  return screen.getByRole('region', { name: 'ivan' });
}

function shownStats() {
  const labels = screen.getAllByRole('term').map((term) => term.textContent);
  const values = screen.getAllByRole('definition').map((definition) => definition.textContent);
  return labels.map((label, index) => `${label}: ${values[index]}`);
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

  test("shows the user's bio", () => {
    const bio = 'I review books on software design.';

    const card = renderLoadedProfile(profileWith({ bio }));

    within(card).getByText(bio);
  });

  test('links to the email that the profile shows', () => {
    const card = renderLoadedProfile(profileWith({ email: 'ivan.petrov@example.com' }));

    const email = within(card).getByRole('link', { name: 'ivan.petrov@example.com' });
    expect(email.getAttribute('href')).toBe('mailto:ivan.petrov@example.com');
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

  test("shows the user's posts, followers, following and likes, a number over 9999 shortened", () => {
    renderLoadedProfile(
      profileWith({ postCount: 8, followerCount: 92_400, followingCount: 30, likeCount: 140 })
    );

    expect(shownStats()).toEqual(['Posts: 8', 'Followers: 92K', 'Following: 30', 'Likes: 140']);
  });

  test('shows the error when the profile fails to load', () => {
    const message = "Can't reach the server. Check your connection.";

    renderOverview({ status: 'failed', message });

    expect(screen.getByRole('alert').textContent).toBe(message);
  });
});
