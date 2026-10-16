import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { errAsync, ok, okAsync, ResultAsync, type Result } from 'neverthrow';
import { useState } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { CallError } from '~/api/errors';
import type { ReplaceSocialLinksError, SocialLinks } from '~/api/generated';
import { saveSocialLinks } from '../profile.data';
import { SocialLinksSection } from '../social-links-section';

vi.mock('~/features/auth/auth.data');
vi.mock('../profile.data');

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

const NO_LINKS: SocialLinks = { linkedin: null, x: null };
const LINKS: SocialLinks = {
  linkedin: 'https://www.linkedin.com/in/ivan-petrov',
  x: 'https://x.com/ivan_petrov',
};

function fieldLabelOf(element: HTMLElement) {
  return element.closest('label')?.firstChild?.textContent ?? undefined;
}

function fieldValue(label: string) {
  return screen.getByLabelText<HTMLInputElement>(label).value;
}

/** The user's own section, which keeps the links the API stored, as the profile page does. */
function OwnSocialLinks({ saved }: { saved: SocialLinks }) {
  const [links, setLinks] = useState(saved);

  return <SocialLinksSection links={links} onSaved={setLinks} />;
}

async function editOwnLinks(saved: SocialLinks) {
  const user = userEvent.setup();
  render(<OwnSocialLinks saved={saved} />);
  await user.click(screen.getByRole('button', { name: 'Edit Social links' }));
  return user;
}

describe('SocialLinksSection', () => {
  describe("on another user's profile", () => {
    test('links to each profile, opening it in a new tab', () => {
      render(<SocialLinksSection links={LINKS} />);

      const section = screen.getByRole('region', { name: 'Social links' });
      const linkedin = within(section).getByRole('link', { name: 'LinkedIn' });
      const x = within(section).getByRole('link', { name: 'X' });
      expect(linkedin.getAttribute('href')).toBe(LINKS.linkedin);
      expect(x.getAttribute('href')).toBe(LINKS.x);
      expect(linkedin.getAttribute('target')).toBe('_blank');
      expect(linkedin.getAttribute('rel')).toBe('noopener noreferrer');
    });

    test('shows only the links the user has', () => {
      render(<SocialLinksSection links={{ ...NO_LINKS, x: LINKS.x }} />);

      screen.getByRole('link', { name: 'X' });
      expect(screen.queryByRole('link', { name: 'LinkedIn' })).toBeNull();
    });

    test('offers no Edit button', () => {
      render(<SocialLinksSection links={LINKS} />);

      expect(screen.queryByRole('button', { name: /Edit/ })).toBeNull();
    });

    test('shows no section when the user has no links', () => {
      render(<SocialLinksSection links={NO_LINKS} />);

      expect(screen.queryByRole('region', { name: 'Social links' })).toBeNull();
    });
  });

  describe("on the user's own profile", () => {
    test('invites the user to add links when there are none', () => {
      render(<OwnSocialLinks saved={NO_LINKS} />);

      const section = screen.getByRole('region', { name: 'Social links' });
      within(section).getByText(/Add your profiles on LinkedIn and X/);
      within(section).getByRole('button', { name: 'Edit Social links' });
    });

    test('fills the form with the saved links on Edit', async () => {
      await editOwnLinks(LINKS);

      expect(fieldValue('LinkedIn')).toBe(LINKS.linkedin);
      expect(fieldValue('X')).toBe(LINKS.x);
      expect(screen.queryByRole('button', { name: 'Edit Social links' })).toBeNull();
    });

    test('adds https:// to a link typed without it, and shows the links as stored', async () => {
      const stored: SocialLinks = { ...NO_LINKS, linkedin: 'https://www.linkedin.com/in/ivan' };
      vi.mocked(saveSocialLinks).mockReturnValue(okAsync(stored));
      const user = await editOwnLinks(NO_LINKS);

      await user.type(screen.getByLabelText('LinkedIn'), ' linkedin.com/in/ivan/ ');
      await user.click(screen.getByRole('button', { name: 'Save' }));

      const link = await screen.findByRole('link', { name: 'LinkedIn' });
      expect(link.getAttribute('href')).toBe(stored.linkedin);
      expect(saveSocialLinks).toHaveBeenCalledExactlyOnceWith({
        linkedin: 'https://linkedin.com/in/ivan/',
        x: null,
      });
    });

    test('removes a link whose field is left empty', async () => {
      vi.mocked(saveSocialLinks).mockReturnValue(okAsync({ ...LINKS, x: null }));
      const user = await editOwnLinks(LINKS);

      await user.clear(screen.getByLabelText('X'));
      await user.click(screen.getByRole('button', { name: 'Save' }));

      await screen.findByRole('button', { name: 'Edit Social links' });
      expect(saveSocialLinks).toHaveBeenCalledExactlyOnceWith({ ...LINKS, x: null });
      expect(screen.queryByRole('link', { name: 'X' })).toBeNull();
    });

    test('disables Save and Cancel while saving', async () => {
      let finish!: (result: Result<SocialLinks, ReplaceSocialLinksError | CallError>) => void;
      vi.mocked(saveSocialLinks).mockReturnValue(
        new ResultAsync(new Promise((resolve) => (finish = resolve)))
      );
      const user = await editOwnLinks(LINKS);

      await user.click(screen.getByRole('button', { name: 'Save' }));

      expect(screen.getByRole('button', { name: 'Saving…' }).hasAttribute('disabled')).toBe(true);
      expect(screen.getByRole('button', { name: 'Cancel' }).hasAttribute('disabled')).toBe(true);
      finish(ok(LINKS));
      await screen.findByRole('button', { name: 'Edit Social links' });
    });

    test('discards the changes on Cancel', async () => {
      const user = await editOwnLinks(LINKS);

      await user.clear(screen.getByLabelText('LinkedIn'));
      await user.click(screen.getByRole('button', { name: 'Cancel' }));

      const linkedin = screen.getByRole('link', { name: 'LinkedIn' });
      expect(linkedin.getAttribute('href')).toBe(LINKS.linkedin);
      expect(saveSocialLinks).not.toHaveBeenCalled();
    });

    test("shows the API's issues under their fields", async () => {
      const message = 'Enter the URL of a LinkedIn profile';
      vi.mocked(saveSocialLinks).mockReturnValue(
        errAsync({
          code: 'INVALID_BODY',
          message: 'Invalid body',
          issues: [{ code: 'custom', path: ['linkedin'], message }],
        })
      );
      const user = await editOwnLinks(LINKS);

      await user.click(screen.getByRole('button', { name: 'Save' }));

      expect(fieldLabelOf(await screen.findByText(message))).toBe('LinkedIn');
    });

    test.each<{ name: string; saveError: ReplaceSocialLinksError | CallError; message: string }>([
      {
        name: 'NETWORK_ERROR',
        saveError: { type: 'NETWORK_ERROR' },
        message: "Can't reach the server. Check your connection.",
      },
      {
        name: 'INTERNAL_ERROR',
        saveError: { code: 'INTERNAL_ERROR', message: 'Internal server error' },
        message: 'Something went wrong. Please try again.',
      },
      {
        name: 'INVALID_ACCESS_TOKEN',
        saveError: { code: 'INVALID_ACCESS_TOKEN', message: 'Invalid access token' },
        message: 'Your session has ended. Log out and log in again to save your links.',
      },
      {
        name: 'a code from a newer API',
        saveError: {
          code: 'LINK_BLOCKED',
          message: 'Link blocked',
        } as unknown as ReplaceSocialLinksError,
        message: 'Something went wrong. Please try again.',
      },
    ])('shows $name above Save, and stays in the form', async ({ saveError, message }) => {
      vi.mocked(saveSocialLinks).mockReturnValue(errAsync(saveError));
      const user = await editOwnLinks(LINKS);

      await user.click(screen.getByRole('button', { name: 'Save' }));

      expect((await screen.findByRole('alert')).textContent).toBe(message);
      screen.getByRole('button', { name: 'Save' });
    });
  });
});
