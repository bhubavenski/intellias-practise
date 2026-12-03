import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { okAsync } from 'neverthrow';
import type { ReactNode } from 'react';
import { Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { BookReview, Tag } from '~/api/generated';
import { registerUser, signinUser } from '~/features/auth/auth.data';
import { ReviewForm } from '~/features/book/review-form';
import { findTags } from '~/features/catalog/catalog.data';
import { LinkForm } from '~/features/post-editor/link-form';
import { saveDraft } from '~/features/post-editor/post-draft.storage';
import { CommentComposer } from '~/features/post/comment-composer';
import { addComment } from '~/features/post/comment.data';
import { makeComment } from '~/features/post/tests/make-comment';
import { BioForm } from '~/features/profile/bio-form';
import { DeleteAccountForm } from '~/features/profile/delete-account-form';
import { InterestsForm } from '~/features/profile/interests-form';
import { deleteUserAccount, saveBio, saveInterests } from '~/features/profile/profile.data';
import { SocialLinksForm } from '~/features/profile/social-links-form';
import { PrefillFormsContext } from '~/prefill-forms';
import NewPostPage from '~/routes/posts.new';
import Register from '~/routes/register';
import {
  SAMPLE_BIO,
  SAMPLE_COMMENT,
  SAMPLE_INTERESTS,
  SAMPLE_LINK_URL,
  SAMPLE_POST_DRAFT,
  SAMPLE_REVIEW,
} from '~/sample-form-values';
import { removeButtonNames } from '~/tests/queries';
import { renderWithSession } from '~/tests/render-with-session';
import { fakeSignedIn, fakeSignedOut, SIGNED_IN_USER } from '~/tests/session';

vi.mock('~/features/auth/auth.data');
vi.mock('~/features/book/book.data');
vi.mock('~/features/catalog/catalog.data');
vi.mock('~/features/image/image.data');
vi.mock('~/features/post/comment.data');
vi.mock('~/features/post/post.data');
vi.mock('~/features/profile/profile.data');

beforeEach(() => {
  fakeSignedIn();
  vi.mocked(findTags).mockReturnValue(okAsync([]));
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  localStorage.clear();
});

const LAW: Tag = { id: 1, name: 'Law' };

const savedReviewWithOverallTwo: BookReview = {
  id: 20,
  reviewer: { id: 120, name: 'ivan', avatar: null },
  scores: {
    overall: 2,
    difficulty: null,
    depth: null,
    relevance: null,
    applicability: null,
    timeliness: null,
  },
  text: 'Too long for what it says.',
  createdAt: '2026-10-12T09:30:00.000Z',
  updatedAt: '2026-10-12T09:30:00.000Z',
};

/** Renders `ui` as the root route does when the server's PREFILL_FORMS is on. */
function renderPrefilled(ui: ReactNode) {
  return render(<PrefillFormsContext value>{ui}</PrefillFormsContext>);
}

function renderPrefilledWithSession(ui: ReactNode, url?: string) {
  return renderWithSession(<PrefillFormsContext value>{ui}</PrefillFormsContext>, url);
}

function renderRegister(url: string) {
  renderPrefilledWithSession(
    <Routes>
      <Route path="/register" element={<Register />} />
      <Route path="*" element={<h1>Next page</h1>} />
    </Routes>,
    url
  );
}

function renderReviewForm(savedReview: BookReview | null) {
  const onSubmit = vi.fn();
  renderPrefilled(
    <ReviewForm
      savedReview={savedReview}
      isSaving={false}
      onCancel={() => {}}
      onSubmit={onSubmit}
      onDelete={() => {}}
    />
  );
  return { onSubmit };
}

function renderNewPostPage() {
  renderPrefilledWithSession(
    <Routes>
      <Route path="/posts/new" element={<NewPostPage />} />
    </Routes>,
    '/posts/new'
  );
}

describe('Forms with PREFILL_FORMS on', () => {
  describe('Sign up', () => {
    beforeEach(() => {
      fakeSignedOut();
      vi.mocked(registerUser).mockReturnValue(
        okAsync({ user: { id: 1, name: 'readerabcdef' }, accessToken: 'access-token' })
      );
      vi.mocked(saveBio).mockReturnValue(okAsync(SAMPLE_BIO));
      vi.mocked(saveInterests).mockReturnValue(okAsync([LAW]));
    });

    test('signs up with a name of letters, its email and a valid password without typing anything', async () => {
      const user = userEvent.setup();
      renderRegister('/register');

      await user.click(screen.getByRole('button', { name: 'Create account' }));

      await screen.findByText('Welcome, readerabcdef!');
      const [registration] = vi.mocked(registerUser).mock.calls[0];
      expect(registration.name).toMatch(/^reader[a-z]{6}$/);
      expect(registration.email).toBe(`${registration.name}@example.com`);
      expect(registration.password).toBe('sample123');
      expect(saveBio).toHaveBeenCalledExactlyOnceWith(SAMPLE_BIO);
      expect(saveInterests).toHaveBeenCalledExactlyOnceWith(SAMPLE_INTERESTS);
    });

    test('fills in another name each time the page opens', () => {
      renderRegister('/register');
      const firstName = screen.getByLabelText<HTMLInputElement>('Name').value;
      cleanup();
      renderRegister('/register');
      const secondName = screen.getByLabelText<HTMLInputElement>('Name').value;

      expect(secondName).not.toBe(firstName);
    });
  });

  describe('Log in', () => {
    test('logs in as the demo reader ivan without typing anything', async () => {
      fakeSignedOut();
      vi.mocked(signinUser).mockReturnValue(okAsync({ accessToken: 'access-token' }));
      const user = userEvent.setup();
      renderRegister('/register?tab=login');

      await user.click(screen.getByRole('button', { name: 'Log in' }));

      expect(signinUser).toHaveBeenCalledExactlyOnceWith({ name: 'ivan', password: 'reader123' });
    });
  });

  describe('Delete account', () => {
    test("confirms with the demo readers' password without typing it", async () => {
      vi.mocked(deleteUserAccount).mockReturnValue(okAsync(undefined));
      const user = userEvent.setup();
      renderPrefilledWithSession(<DeleteAccountForm />);

      await user.click(await screen.findByRole('button', { name: 'Delete account' }));

      expect(deleteUserAccount).toHaveBeenCalledExactlyOnceWith('reader123');
    });
  });

  describe('Bio', () => {
    test('fills in the sample bio when no bio is saved', () => {
      renderPrefilled(<BioForm saved="" onSaved={() => {}} onCancel={() => {}} />);

      expect(screen.getByLabelText<HTMLTextAreaElement>('Bio').value).toBe(SAMPLE_BIO);
    });

    test('keeps the saved bio', () => {
      renderPrefilled(<BioForm saved="I read about law." onSaved={() => {}} onCancel={() => {}} />);

      expect(screen.getByLabelText<HTMLTextAreaElement>('Bio').value).toBe('I read about law.');
    });
  });

  describe('Social links', () => {
    test('fills in both sample links when no link is saved', () => {
      renderPrefilled(
        <SocialLinksForm saved={{ linkedin: null, x: null }} onSaved={() => {}} onCancel={() => {}} />
      );

      expect(screen.getByLabelText<HTMLInputElement>('LinkedIn').value).toBe(
        'https://www.linkedin.com/in/sample-reader'
      );
      expect(screen.getByLabelText<HTMLInputElement>('X').value).toBe('https://x.com/sample_reader');
    });

    test('leaves X empty next to a saved LinkedIn link', () => {
      const linkedin = 'https://www.linkedin.com/in/ivan-petrov';
      renderPrefilled(
        <SocialLinksForm saved={{ linkedin, x: null }} onSaved={() => {}} onCancel={() => {}} />
      );

      expect(screen.getByLabelText<HTMLInputElement>('LinkedIn').value).toBe(linkedin);
      expect(screen.getByLabelText<HTMLInputElement>('X').value).toBe('');
    });
  });

  describe('Interests', () => {
    test('fills in the sample topics when no topic is saved', () => {
      renderPrefilled(<InterestsForm saved={[]} onSaved={() => {}} onCancel={() => {}} />);

      expect(removeButtonNames()).toEqual(SAMPLE_INTERESTS.map((name) => `Remove ${name}`));
    });

    test('keeps the saved topics', () => {
      renderPrefilled(<InterestsForm saved={[LAW]} onSaved={() => {}} onCancel={() => {}} />);

      expect(removeButtonNames()).toEqual(['Remove Law']);
    });
  });

  describe('Review', () => {
    test('submits the sample scores and text when the reader has no saved review', async () => {
      const user = userEvent.setup();
      const { onSubmit } = renderReviewForm(null);

      await user.click(screen.getByRole('button', { name: 'Submit' }));

      expect(onSubmit).toHaveBeenCalledExactlyOnceWith(SAMPLE_REVIEW);
    });

    test("submits the reader's saved review instead of the sample", async () => {
      const user = userEvent.setup();
      const { onSubmit } = renderReviewForm(savedReviewWithOverallTwo);

      await user.click(screen.getByRole('button', { name: 'Submit' }));

      const { scores, text } = savedReviewWithOverallTwo;
      expect(onSubmit).toHaveBeenCalledExactlyOnceWith({ scores, text });
    });
  });

  describe('Comment', () => {
    test('fills in the sample comment, and fills it in again once a comment is sent', async () => {
      vi.mocked(addComment).mockReturnValue(okAsync(makeComment(9)));
      const user = userEvent.setup();
      renderPrefilledWithSession(
        <CommentComposer
          postId={101}
          parentCommentId={null}
          label="Write a comment"
          placeholder="Share your thoughts"
          rows={3}
          onAdded={() => {}}
        />
      );
      const textbox = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Write a comment' });
      expect(textbox.value).toBe(SAMPLE_COMMENT);

      await user.clear(textbox);
      await user.type(textbox, 'My own comment');
      await user.click(screen.getByRole('button', { name: 'Send' }));

      await waitFor(() => expect(textbox.value).toBe(SAMPLE_COMMENT));
      expect(addComment).toHaveBeenCalledExactlyOnceWith(101, {
        text: 'My own comment',
        parentCommentId: null,
      });
    });
  });

  describe('New post', () => {
    test('starts as the sample post', async () => {
      renderNewPostPage();

      const title = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'Title' });
      expect(title.value).toBe(SAMPLE_POST_DRAFT.title);
      expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Summary' }).value).toBe(
        SAMPLE_POST_DRAFT.summary
      );
      expect(await screen.findByRole('heading', { name: 'Names first' })).toBeDefined();
      expect(removeButtonNames()).toEqual(SAMPLE_POST_DRAFT.tags.map((tag) => `Remove ${tag}`));
    });

    test('restores the draft the browser kept instead of the sample', async () => {
      saveDraft({ userId: SIGNED_IN_USER.id }, { ...SAMPLE_POST_DRAFT, title: 'My own title' });
      renderNewPostPage();

      const title = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'Title' });
      expect(title.value).toBe('My own title');
    });
  });

  describe('Link', () => {
    test('fills in a sample address for text without a link', () => {
      renderPrefilled(<LinkForm initialUrl="" onSave={() => {}} onCancel={() => {}} />);

      expect(screen.getByLabelText<HTMLInputElement>('Link address').value).toBe(SAMPLE_LINK_URL);
    });

    test('keeps the address of an existing link', () => {
      renderPrefilled(
        <LinkForm initialUrl="https://refactoring.guru" onSave={() => {}} onCancel={() => {}} />
      );

      expect(screen.getByLabelText<HTMLInputElement>('Link address').value).toBe(
        'https://refactoring.guru'
      );
    });
  });
});
