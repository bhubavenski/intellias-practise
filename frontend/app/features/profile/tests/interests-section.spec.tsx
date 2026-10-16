import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { errAsync, okAsync } from 'neverthrow';
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { CallError } from '~/api/errors';
import type { ReplaceInterestsError, Tag } from '~/api/generated';
import { findTags } from '~/features/catalog/catalog.data';
import { descriptionOf, removeButtonNames } from '~/tests/queries';
import { InterestsSection } from '../interests-section';
import { saveInterests } from '../profile.data';
import { OwnProfileSections, profileWith } from './own-profile-sections';

vi.mock('~/features/auth/auth.data');
vi.mock('~/features/catalog/catalog.data');
vi.mock('../profile.data');

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

const LAW: Tag = { id: 1, name: 'Law' };
const ETHICS: Tag = { id: 2, name: 'Ethics' };

function chipNames(container: HTMLElement) {
  return within(container)
    .getAllByRole('listitem')
    .map((item) => item.textContent);
}

async function editOwnInterests(interests: Tag[]) {
  const user = userEvent.setup();
  render(<OwnProfileSections profile={profileWith({ interests })} />);
  await user.click(screen.getByRole('button', { name: 'Edit Interests' }));
  const input = screen.getByRole('combobox', { name: 'Topics' });
  return { user, input };
}

describe('InterestsSection', () => {
  describe("on another user's profile", () => {
    test('shows each interest as a chip, without Remove or Edit buttons', () => {
      render(<InterestsSection interests={[LAW, ETHICS]} />);

      const section = screen.getByRole('region', { name: 'Interests' });
      expect(chipNames(section)).toEqual(['Law', 'Ethics']);
      expect(within(section).queryByRole('button')).toBeNull();
    });

    test('shows no section when the user has no interests', () => {
      render(<InterestsSection interests={[]} />);

      expect(screen.queryByRole('region', { name: 'Interests' })).toBeNull();
    });
  });

  describe("on the user's own profile", () => {
    test('invites the user to add interests when there are none', () => {
      render(<OwnProfileSections profile={profileWith({ interests: [] })} />);

      const section = screen.getByRole('region', { name: 'Interests' });
      within(section).getByText(/Add the topics you like to read about/);
      within(section).getByRole('button', { name: 'Edit Interests' });
    });

    test('fills the field with the saved interests on Edit', async () => {
      await editOwnInterests([LAW, ETHICS]);

      expect(removeButtonNames()).toEqual(['Remove Law', 'Remove Ethics']);
      expect(screen.queryByRole('button', { name: 'Edit Interests' })).toBeNull();
    });

    test('saves the chosen names, and shows the interests as the API stored them', async () => {
      vi.mocked(findTags).mockReturnValue(okAsync([ETHICS]));
      vi.mocked(saveInterests).mockReturnValue(okAsync([LAW, ETHICS]));
      const { user, input } = await editOwnInterests([LAW]);

      await user.type(input, 'eth');
      await screen.findByRole('option', { name: 'Ethics' });
      await user.keyboard('{Enter}');
      await user.click(screen.getByRole('button', { name: 'Save' }));

      const section = await screen.findByRole('region', { name: 'Interests' });
      await within(section).findByRole('button', { name: 'Edit Interests' });
      expect(chipNames(section)).toEqual(['Law', 'Ethics']);
      expect(saveInterests).toHaveBeenCalledExactlyOnceWith(['Law', 'Ethics']);
    });

    test('discards the changes on Cancel', async () => {
      const { user } = await editOwnInterests([LAW, ETHICS]);

      await user.click(screen.getByRole('button', { name: 'Remove Law' }));
      await user.click(screen.getByRole('button', { name: 'Cancel' }));

      expect(chipNames(screen.getByRole('region', { name: 'Interests' }))).toEqual([
        'Law',
        'Ethics',
      ]);
      expect(saveInterests).not.toHaveBeenCalled();
    });

    test("shows the API's issue about the interests under the field", async () => {
      const message = 'Choose up to 20 interests.';
      vi.mocked(saveInterests).mockReturnValue(
        errAsync({
          code: 'INVALID_BODY',
          message: 'Invalid body',
          issues: [{ code: 'too_big', path: ['interests'], message }],
        })
      );
      const { user, input } = await editOwnInterests([LAW]);

      await user.click(screen.getByRole('button', { name: 'Save' }));

      await screen.findByText(message);
      expect(descriptionOf(input)).toBe(message);
      expect(input.getAttribute('aria-invalid')).toBe('true');
    });

    test.each<{ name: string; saveError: ReplaceInterestsError | CallError; message: string }>([
      {
        name: 'NETWORK_ERROR',
        saveError: { type: 'NETWORK_ERROR' },
        message: "Can't reach the server. Check your connection.",
      },
      {
        name: 'INVALID_ACCESS_TOKEN',
        saveError: { code: 'INVALID_ACCESS_TOKEN', message: 'Invalid access token' },
        message: 'Your session has ended. Log out and log in again to save your interests.',
      },
      {
        name: 'a code from a newer API',
        saveError: {
          code: 'TAG_BLOCKED',
          message: 'Tag blocked',
        } as unknown as ReplaceInterestsError,
        message: 'Something went wrong. Please try again.',
      },
    ])('shows $name above Save, and stays in the form', async ({ saveError, message }) => {
      vi.mocked(saveInterests).mockReturnValue(errAsync(saveError));
      const { user } = await editOwnInterests([LAW]);

      await user.click(screen.getByRole('button', { name: 'Save' }));

      expect((await screen.findByRole('alert')).textContent).toBe(message);
      screen.getByRole('button', { name: 'Save' });
    });
  });
});
