import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { errAsync, okAsync, ResultAsync } from 'neverthrow';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { DEFAULT_AVATAR_URL } from '~/components/avatar';
import { notify } from '~/components/notify';
import { renderWithSession } from '~/tests/render-with-session';
import { fakeSignedIn } from '~/tests/session';
import {
  addComment,
  editComment,
  fetchComments,
  fetchReplies,
  removeComment,
  setCommentLiked,
} from '../comment.data';
import { PostComments } from '../post-comments';
import { makeComment } from './make-comment';

vi.mock('~/features/auth/auth.data');
vi.mock('../comment.data');
vi.mock('~/components/notify');

const MARIA = { id: 8, name: 'maria', avatar: null };

beforeEach(() => {
  fakeSignedIn(MARIA);
  vi.mocked(fetchComments).mockReturnValue(okAsync({ comments: [], nextAfter: null }));
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

function renderPostComments(commentCount = 0) {
  renderWithSession(<PostComments postId={101} commentCount={commentCount} />);
}

function fakeCommentsPage(...comments: ReturnType<typeof makeComment>[]) {
  vi.mocked(fetchComments).mockReturnValue(okAsync({ comments, nextAfter: null }));
}

describe('PostComments', () => {
  describe('the list', () => {
    test('shows the comment count in compact form in the heading', async () => {
      renderPostComments(2400);

      expect(await screen.findByRole('heading', { name: 'Comments (2.4K)' })).toBeTruthy();
    });

    test('shows the author, the date, the text and the likes of a comment', async () => {
      fakeCommentsPage(makeComment(1, { likeCount: 111 }));

      renderPostComments(1);

      const item = await screen.findByRole('listitem');
      expect(within(item).getByRole('link', { name: 'ivan' }).getAttribute('href')).toBe(
        '/users/7'
      );
      expect(within(item).getByText('Jun 30, 2025')).toBeTruthy();
      expect(within(item).getByText('Comment number 1')).toBeTruthy();
      expect(within(item).getByRole('button', { name: 'Like' }).textContent).toBe('111');
    });

    test("shows the author's picture", async () => {
      const avatar = { id: '0b7e2f4e-6f6c-4a5e-9d55-3c1f2a8b9e01', width: 800, height: 800 };
      fakeCommentsPage(makeComment(1, { author: { id: 7, name: 'ivan', avatar } }));

      renderPostComments(1);

      const item = await screen.findByRole('listitem');
      expect(item.querySelector('img')?.getAttribute('src')).toBe(
        `http://localhost:3000/images/${avatar.id}`
      );
    });

    test('shows the dog with a book for an author without a picture', async () => {
      fakeCommentsPage(makeComment(1));

      renderPostComments(1);

      const item = await screen.findByRole('listitem');
      expect(item.querySelector('img')?.getAttribute('src')).toBe(DEFAULT_AVATAR_URL);
    });

    test('invites the first comment on a post without any', async () => {
      renderPostComments();

      expect(await screen.findByText('No comments yet. Be the first to write one.')).toBeTruthy();
    });

    test('notifies that the post is gone for POST_NOT_FOUND', async () => {
      vi.mocked(fetchComments).mockReturnValue(
        errAsync({ code: 'POST_NOT_FOUND', message: 'Post not found' })
      );

      renderPostComments();

      await waitFor(() =>
        expect(notify.error).toHaveBeenCalledExactlyOnceWith('This post is gone.')
      );
    });

    test('loads the next page after the last comment of the page shown', async () => {
      const user = userEvent.setup();
      vi.mocked(fetchComments)
        .mockReturnValueOnce(okAsync({ comments: [makeComment(1)], nextAfter: 1 }))
        .mockReturnValueOnce(okAsync({ comments: [makeComment(2)], nextAfter: null }));
      renderPostComments(2);

      await user.click(await screen.findByRole('button', { name: 'Show more comments' }));

      expect(await screen.findByText('Comment number 2')).toBeTruthy();
      expect(fetchComments).toHaveBeenLastCalledWith(101, 1);
      expect(screen.queryByRole('button', { name: 'Show more comments' })).toBeNull();
    });
  });

  describe('liking a comment', () => {
    test('shows the like at once, before the API has answered', async () => {
      const user = userEvent.setup();
      fakeCommentsPage(makeComment(1, { likeCount: 4 }));
      vi.mocked(setCommentLiked).mockReturnValue(new ResultAsync(new Promise(() => {})));
      renderPostComments(1);

      await user.click(await screen.findByRole('button', { name: 'Like' }));

      const likeButton = screen.getByRole('button', { name: 'Like' });
      expect(likeButton.textContent).toBe('5');
      expect(likeButton.getAttribute('aria-pressed')).toBe('true');
      expect(setCommentLiked).toHaveBeenCalledExactlyOnceWith(1, true);
    });

    test('takes the like of a comment you like back with a second click', async () => {
      const user = userEvent.setup();
      fakeCommentsPage(makeComment(1, { likeCount: 4, likedByMe: true }));
      vi.mocked(setCommentLiked).mockReturnValue(okAsync(undefined));
      renderPostComments(1);

      await user.click(await screen.findByRole('button', { name: 'Like' }));

      expect(screen.getByRole('button', { name: 'Like' }).textContent).toBe('3');
      expect(setCommentLiked).toHaveBeenCalledExactlyOnceWith(1, false);
    });

    test('takes the like back and notifies when the API refuses it', async () => {
      const user = userEvent.setup();
      fakeCommentsPage(makeComment(1, { likeCount: 4 }));
      vi.mocked(setCommentLiked).mockReturnValue(
        errAsync({ code: 'COMMENT_NOT_FOUND', message: 'Comment not found' })
      );
      renderPostComments(1);

      await user.click(await screen.findByRole('button', { name: 'Like' }));

      await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Like' }).textContent).toBe('4')
      );
      expect(screen.getByRole('button', { name: 'Like' }).getAttribute('aria-pressed')).toBe(
        'false'
      );
      expect(notify.error).toHaveBeenCalledExactlyOnceWith('This comment is gone.');
    });
  });

  describe('the menu of a comment', () => {
    test('is offered only on your own comments', async () => {
      fakeCommentsPage(makeComment(1, { author: MARIA }), makeComment(2));

      renderPostComments(2);

      await screen.findAllByRole('listitem');
      expect(screen.getAllByRole('button', { name: 'More actions for your comment' })).toHaveLength(
        1
      );
    });

    test('offers Edit and Delete', async () => {
      const user = userEvent.setup();
      fakeCommentsPage(makeComment(1, { author: MARIA }));
      renderPostComments(1);

      await user.click(
        await screen.findByRole('button', { name: 'More actions for your comment' })
      );

      expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
        'Edit',
        'Delete',
      ]);
    });
  });

  describe('editing a comment', () => {
    async function startEditing(user: ReturnType<typeof userEvent.setup>) {
      await user.click(
        await screen.findByRole('button', { name: 'More actions for your comment' })
      );
      await user.click(screen.getByRole('menuitem', { name: 'Edit' }));
      return screen.getByRole('textbox', { name: 'Edit your comment' }) as HTMLTextAreaElement;
    }

    test('opens a field with the text of the comment', async () => {
      const user = userEvent.setup();
      fakeCommentsPage(makeComment(1, { author: MARIA, text: 'Agreed' }));
      renderPostComments(1);

      const field = await startEditing(user);

      expect(field.value).toBe('Agreed');
    });

    test('can be saved only once the text is changed', async () => {
      const user = userEvent.setup();
      fakeCommentsPage(makeComment(1, { author: MARIA, text: 'Agreed' }));
      renderPostComments(1);
      const field = await startEditing(user);
      const saveButton = screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement;
      expect(saveButton.disabled).toBe(true);

      await user.type(field, '!');

      expect(saveButton.disabled).toBe(false);
    });

    test('sends the new text, then loads the list again and closes the field', async () => {
      const user = userEvent.setup();
      fakeCommentsPage(makeComment(1, { author: MARIA, text: 'Agreed' }));
      vi.mocked(editComment).mockReturnValue(
        okAsync(makeComment(1, { author: MARIA, text: 'Agreed!' }))
      );
      renderPostComments(1);
      const field = await startEditing(user);
      await waitFor(() => expect(fetchComments).toHaveBeenCalledTimes(1));

      await user.type(field, '!');
      await user.click(screen.getByRole('button', { name: 'Save' }));

      await waitFor(() =>
        expect(screen.queryByRole('textbox', { name: 'Edit your comment' })).toBeNull()
      );
      expect(editComment).toHaveBeenCalledExactlyOnceWith(1, 'Agreed!');
      expect(fetchComments).toHaveBeenCalledTimes(2);
    });

    test('keeps the field and notifies what failed when the API refuses the text', async () => {
      const user = userEvent.setup();
      fakeCommentsPage(makeComment(1, { author: MARIA, text: 'Agreed' }));
      vi.mocked(editComment).mockReturnValue(
        errAsync({ code: 'COMMENT_NOT_FOUND', message: 'Comment not found' })
      );
      renderPostComments(1);
      const field = await startEditing(user);

      await user.type(field, '!');
      await user.click(screen.getByRole('button', { name: 'Save' }));

      await waitFor(() =>
        expect(notify.error).toHaveBeenCalledExactlyOnceWith('This comment is gone.')
      );
      expect(field.value).toBe('Agreed!');
    });

    test('closes the field without sending when it is cancelled', async () => {
      const user = userEvent.setup();
      fakeCommentsPage(makeComment(1, { author: MARIA, text: 'Agreed' }));
      renderPostComments(1);
      const field = await startEditing(user);

      await user.type(field, '!');
      await user.click(screen.getByRole('button', { name: 'Cancel' }));

      expect(screen.queryByRole('textbox', { name: 'Edit your comment' })).toBeNull();
      expect(screen.getByText('Agreed')).toBeTruthy();
      expect(editComment).not.toHaveBeenCalled();
    });
  });

  describe('deleting a comment', () => {
    async function askToDelete(user: ReturnType<typeof userEvent.setup>) {
      await user.click(
        await screen.findByRole('button', { name: 'More actions for your comment' })
      );
      await user.click(screen.getByRole('menuitem', { name: 'Delete' }));
    }

    test('asks to confirm, and deletes nothing when it is cancelled', async () => {
      const user = userEvent.setup();
      fakeCommentsPage(makeComment(1, { author: MARIA }));
      renderPostComments(1);

      await askToDelete(user);
      await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));

      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(removeComment).not.toHaveBeenCalled();
    });

    test('deletes the comment once confirmed, then loads the list without it', async () => {
      const user = userEvent.setup();
      fakeCommentsPage(makeComment(1, { author: MARIA }));
      vi.mocked(removeComment).mockReturnValue(okAsync(undefined));
      renderPostComments(1);
      await askToDelete(user);
      fakeCommentsPage();

      await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));

      await waitFor(() => expect(screen.queryByText('Comment number 1')).toBeNull());
      expect(removeComment).toHaveBeenCalledExactlyOnceWith(1);
    });

    test('takes the comment and its replies off the count', async () => {
      const user = userEvent.setup();
      fakeCommentsPage(makeComment(1, { author: MARIA, replyCount: 2 }));
      vi.mocked(removeComment).mockReturnValue(okAsync(undefined));
      renderPostComments(3);
      await askToDelete(user);
      fakeCommentsPage();

      await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));

      expect(await screen.findByRole('heading', { name: 'Comments (0)' })).toBeTruthy();
    });

    test('takes one off the count for a reply', async () => {
      const user = userEvent.setup();
      fakeCommentsPage(makeComment(5, { replyCount: 1 }));
      vi.mocked(fetchReplies).mockReturnValue(
        okAsync({
          comments: [makeComment(6, { parentCommentId: 5, author: MARIA })],
          nextAfter: null,
        })
      );
      vi.mocked(removeComment).mockReturnValue(okAsync(undefined));
      renderPostComments(2);
      await user.click(await screen.findByRole('button', { name: 'See 1 Reply' }));
      await askToDelete(user);
      vi.mocked(fetchReplies).mockReturnValue(okAsync({ comments: [], nextAfter: null }));

      await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));

      expect(await screen.findByRole('heading', { name: 'Comments (1)' })).toBeTruthy();
      expect(removeComment).toHaveBeenCalledExactlyOnceWith(6);
    });

    test('keeps the comment and notifies what failed when the API refuses it', async () => {
      const user = userEvent.setup();
      fakeCommentsPage(makeComment(1, { author: MARIA }));
      vi.mocked(removeComment).mockReturnValue(
        errAsync({ code: 'NOT_COMMENT_AUTHOR', message: 'Only the author may change the comment' })
      );
      renderPostComments(1);
      await askToDelete(user);

      await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));

      await waitFor(() =>
        expect(notify.error).toHaveBeenCalledExactlyOnceWith(
          'You can change only your own comments.'
        )
      );
      expect(screen.getByText('Comment number 1')).toBeTruthy();
    });
  });

  describe('writing a comment', () => {
    test('can be sent only once it has text', async () => {
      const user = userEvent.setup();
      renderPostComments();
      const sendButton = (await screen.findByRole('button', {
        name: 'Send',
      })) as HTMLButtonElement;
      expect(sendButton.disabled).toBe(true);

      await user.type(screen.getByRole('textbox', { name: 'Write your comment' }), 'Great read');

      expect(sendButton.disabled).toBe(false);
    });

    test('is sent to the post, then the list is loaded again and the field is cleared', async () => {
      const user = userEvent.setup();
      vi.mocked(addComment).mockReturnValue(okAsync(makeComment(9, { author: MARIA })));
      renderPostComments(2);
      const field = await screen.findByRole('textbox', { name: 'Write your comment' });
      await waitFor(() => expect(fetchComments).toHaveBeenCalledTimes(1));

      await user.type(field, 'Great read');
      await user.click(screen.getByRole('button', { name: 'Send' }));

      await waitFor(() => expect((field as HTMLTextAreaElement).value).toBe(''));
      expect(addComment).toHaveBeenCalledExactlyOnceWith(101, {
        text: 'Great read',
        parentCommentId: null,
      });
      expect(fetchComments).toHaveBeenCalledTimes(2);
      expect(screen.getByRole('heading', { name: 'Comments (3)' })).toBeTruthy();
    });

    test('keeps the text and notifies what failed when the API refuses it', async () => {
      const user = userEvent.setup();
      vi.mocked(addComment).mockReturnValue(
        errAsync({ code: 'POST_NOT_FOUND', message: 'Post not found' })
      );
      renderPostComments();
      const field = await screen.findByRole('textbox', { name: 'Write your comment' });

      await user.type(field, 'Great read');
      await user.click(screen.getByRole('button', { name: 'Send' }));

      await waitFor(() =>
        expect(notify.error).toHaveBeenCalledExactlyOnceWith('This post is gone.')
      );
      expect((field as HTMLTextAreaElement).value).toBe('Great read');
    });
  });

  describe('replies', () => {
    test('offers no replies for a comment without any', async () => {
      fakeCommentsPage(makeComment(1, { replyCount: 0 }));

      renderPostComments(1);

      await screen.findByRole('listitem');
      expect(screen.queryByRole('button', { name: /^(See|Hide) \d+ Repl(y|ies)$/ })).toBeNull();
    });

    test('loads the replies when they are opened, and hides them when they are closed', async () => {
      const user = userEvent.setup();
      fakeCommentsPage(makeComment(5, { replyCount: 2 }));
      vi.mocked(fetchReplies).mockReturnValue(
        okAsync({
          comments: [
            makeComment(6, { parentCommentId: 5, text: 'First reply' }),
            makeComment(7, { parentCommentId: 5, text: 'Second reply' }),
          ],
          nextAfter: null,
        })
      );
      renderPostComments(3);

      await user.click(await screen.findByRole('button', { name: 'See 2 Replies' }));

      expect(await screen.findByText('First reply')).toBeTruthy();
      expect(screen.getByText('Second reply')).toBeTruthy();
      expect(fetchReplies).toHaveBeenCalledExactlyOnceWith(5, undefined);

      await user.click(screen.getByRole('button', { name: 'Hide 2 Replies' }));

      expect(screen.queryByText('First reply')).toBeNull();
    });

    test('has no Reply button on a reply', async () => {
      const user = userEvent.setup();
      fakeCommentsPage(makeComment(5, { replyCount: 1 }));
      vi.mocked(fetchReplies).mockReturnValue(
        okAsync({ comments: [makeComment(6, { parentCommentId: 5 })], nextAfter: null })
      );
      renderPostComments(2);

      await user.click(await screen.findByRole('button', { name: 'See 1 Reply' }));

      await screen.findByText('Comment number 6');
      expect(screen.getAllByRole('button', { name: 'Reply' })).toHaveLength(1);
    });

    test('sends a reply to the comment, then shows the replies', async () => {
      const user = userEvent.setup();
      fakeCommentsPage(makeComment(5));
      vi.mocked(addComment).mockReturnValue(
        okAsync(makeComment(6, { parentCommentId: 5, text: 'Agreed' }))
      );
      vi.mocked(fetchReplies).mockReturnValue(okAsync({ comments: [], nextAfter: null }));
      renderPostComments(1);

      await user.click(await screen.findByRole('button', { name: 'Reply' }));
      const field = screen.getByRole('textbox', { name: 'Write your reply' });
      await user.type(field, 'Agreed');
      await user.click(within(field.closest('form')!).getByRole('button', { name: 'Send' }));

      await waitFor(() =>
        expect(screen.queryByRole('textbox', { name: 'Write your reply' })).toBeNull()
      );
      expect(addComment).toHaveBeenCalledExactlyOnceWith(101, {
        text: 'Agreed',
        parentCommentId: 5,
      });
      await waitFor(() => expect(fetchReplies).toHaveBeenCalledWith(5, undefined));
      expect(screen.getByRole('heading', { name: 'Comments (2)' })).toBeTruthy();
    });
  });
});
