import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { DEFAULT_AVATAR_URL } from '~/components/avatar';
import type { SessionUser } from '~/features/auth/auth.data';
import { useAuth } from '~/features/auth/auth-provider';
import { renderWithSession } from '~/tests/render-with-session';
import { fakeSignedIn, SIGNED_IN_USER } from '~/tests/session';
import { CommentComposer } from '../comment-composer';

vi.mock('~/features/auth/auth.data');

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

/** The composer appears only once the session is restored, so its avatar is the reader's. */
function ComposerOnceSignedIn() {
  const { status } = useAuth();
  const isSignedIn = status === 'signed-in';

  return isSignedIn ? (
    <CommentComposer
      postId={101}
      parentCommentId={null}
      label="Write your comment"
      placeholder="Write your comments here..."
      rows={4}
      onAdded={doNothing}
    />
  ) : null;

  function doNothing() {}
}

async function renderComposerSignedInAs(reader: SessionUser) {
  fakeSignedIn(reader);
  const { container } = renderWithSession(<ComposerOnceSignedIn />);
  await screen.findByRole('textbox', { name: 'Write your comment' });
  return container;
}

function avatarOf(composer: HTMLElement) {
  return composer.querySelector('img')?.getAttribute('src');
}

describe('CommentComposer', () => {
  test("shows the signed-in reader's own picture", async () => {
    const avatar = { id: '0b7e2f4e-6f6c-4a5e-9d55-3c1f2a8b9e01', width: 800, height: 800 };

    const composer = await renderComposerSignedInAs({ ...SIGNED_IN_USER, avatar });

    expect(avatarOf(composer)).toBe(`http://localhost:3000/images/${avatar.id}`);
  });

  test('shows the dog with a book for a signed-in reader without a picture', async () => {
    const composer = await renderComposerSignedInAs({ ...SIGNED_IN_USER, avatar: null });

    expect(avatarOf(composer)).toBe(DEFAULT_AVATAR_URL);
  });
});
