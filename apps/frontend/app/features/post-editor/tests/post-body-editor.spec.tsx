import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Editor } from '@tiptap/core';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { PostBodyEditor } from '../post-body-editor';

afterEach(() => {
  cleanup();
});

async function renderBodyEditor(initialMarkdown = '') {
  const onChange = vi.fn();
  render(<PostBodyEditor initialMarkdown={initialMarkdown} onChange={onChange} isFocusMode={false} />);
  const body = await screen.findByRole('textbox', { name: 'Body' });
  await userEvent.click(body);

  return { body, onChange, lastMarkdown };

  function lastMarkdown() {
    return onChange.mock.lastCall?.[0].markdown.trim();
  }
}

/** The text that the toolbar formats is chosen with the editor's own command. */
function selectText(body: HTMLElement, from: number, to: number) {
  act(() => {
    editorOf(body).commands.setTextSelection({ from, to });
  });
}

function editorOf(body: HTMLElement) {
  return (body as HTMLElement & { editor: Editor }).editor;
}

function placeCursor(body: HTMLElement, position: number) {
  selectText(body, position, position);
}

function selectedText(body: HTMLElement) {
  const { doc, selection } = editorOf(body).state;
  return doc.textBetween(selection.from, selection.to, '\n');
}

/** The clipboard of a copy or paste event, which jsdom doesn't have. */
function makeClipboard(data: Record<string, string> = {}) {
  const contents = new Map(Object.entries(data));
  return {
    get types() {
      return [...contents.keys()];
    },
    getData: (type: string) => contents.get(type) ?? '',
    setData: (type: string, value: string) => void contents.set(type, value),
    clearData: () => contents.clear(),
  };
}

function marginLabels(body: HTMLElement) {
  return Array.from(body.children, (block) => block.getAttribute('data-block-label'));
}

describe('PostBodyEditor', () => {
  test('starts with the Markdown it is given', async () => {
    await renderBodyEditor('# Origins\n\nIt began with **need**.');

    screen.getByRole('heading', { level: 1, name: 'Origins' });
    expect(screen.getByText('need').tagName).toBe('STRONG');
  });

  test('reports what is typed as Markdown, with its word count', async () => {
    const { onChange } = await renderBodyEditor();

    await userEvent.keyboard('Hello, wide world');

    await waitFor(() =>
      expect(onChange).toHaveBeenLastCalledWith({ markdown: 'Hello, wide world', wordCount: 3 })
    );
  });

  describe('slash commands', () => {
    test('lists the block types whose name or command starts with what follows "/"', async () => {
      await renderBodyEditor();

      await userEvent.keyboard('/h');

      const options = screen.getAllByRole('option').map((option) => option.firstChild?.textContent);
      expect(options).toEqual(['Heading 1', 'Heading 2', 'Heading 3', 'Heading 4', 'Divider']);
    });

    test.each([
      ['/h1', '# Origins'],
      ['/h2', '## Origins'],
      ['/h3', '### Origins'],
      ['/h4', '#### Origins'],
      ['/ul', '- Origins'],
      ['/ol', '1. Origins'],
      ['/quote', '> Origins'],
    ])('turns the line into the block of %s on Enter', async (command, markdown) => {
      const { lastMarkdown } = await renderBodyEditor();

      await userEvent.keyboard(`${command}{Enter}Origins`);

      expect(lastMarkdown()).toBe(markdown);
    });

    test('chooses the next block type with the down arrow', async () => {
      const { lastMarkdown } = await renderBodyEditor();

      await userEvent.keyboard('/list{ArrowDown}{Enter}Origins');

      expect(lastMarkdown()).toBe('1. Origins');
    });

    test('keeps the command as text when Escape closes the list', async () => {
      const { lastMarkdown } = await renderBodyEditor();

      await userEvent.keyboard('/h2{Escape}');

      expect(screen.queryByRole('listbox', { name: 'Blocks' })).toBeNull();
      expect(lastMarkdown()).toBe('/h2');
    });

    test('lists nothing inside a code block', async () => {
      await renderBodyEditor('```\ncode\n```');

      await userEvent.keyboard(' /h');

      expect(screen.queryByRole('listbox', { name: 'Blocks' })).toBeNull();
    });
  });

  test('names each block in the margin, numbering the paragraphs', async () => {
    const { body } = await renderBodyEditor(
      'First\n\n## Origins\n\nSecond\n\n> Quoted\n\n- Item\n\nThird'
    );

    expect(marginLabels(body)).toEqual([
      'Paragraph 1',
      'Heading 2',
      'Paragraph 2',
      'Quote',
      'Bullet list',
      'Paragraph 3',
    ]);
  });

  describe('Ctrl+A', () => {
    test('selects the text of the block with the cursor', async () => {
      const { body } = await renderBodyEditor('First block\n\nSecond block');
      placeCursor(body, 17);

      await userEvent.keyboard('{Control>}a{/Control}');

      expect(selectedText(body)).toBe('Second block');
    });

    test('selects the whole body when the text of the block is selected already', async () => {
      const { body } = await renderBodyEditor('First block\n\nSecond block');
      placeCursor(body, 17);

      await userEvent.keyboard('{Control>}a{/Control}{Control>}a{/Control}');

      expect(selectedText(body)).toBe('First block\nSecond block');
    });

    test('selects the whole body when the focus is in no field of the page', async () => {
      const { body } = await renderBodyEditor('First block\n\nSecond block');
      act(() => body.blur());

      await userEvent.keyboard('{Control>}a{/Control}');

      await waitFor(() => expect(document.activeElement).toBe(body));
      expect(selectedText(body)).toBe('First block\nSecond block');
    });
  });

  describe('copy and paste', () => {
    test('pastes formatted text into the paragraph with the cursor as plain text, its lines as line breaks', async () => {
      const { body } = await renderBodyEditor('Before after');
      placeCursor(body, 8);

      fireEvent.paste(body, {
        clipboardData: makeClipboard({
          'text/html': '<h1>Big</h1><p><strong>bold</strong></p>',
          'text/plain': 'Big\n\nbold ',
        }),
      });

      expect(body.children).toHaveLength(1);
      expect(body.firstElementChild?.innerHTML).toBe('Before Big<br>bold after');
    });

    test('pastes text into a code block with its lines kept as they are', async () => {
      const { body, lastMarkdown } = await renderBodyEditor('```\nfirst\n```');
      placeCursor(body, 6);

      fireEvent.paste(body, { clipboardData: makeClipboard({ 'text/plain': '\nsecond\nthird' }) });

      expect(lastMarkdown()).toBe('```\nfirst\nsecond\nthird\n```');
    });

    test('copies the whole block with the cursor when no text is selected', async () => {
      const { body } = await renderBodyEditor('First block\n\n## Origins');
      placeCursor(body, 17);
      const clipboard = makeClipboard();

      fireEvent.copy(body, { clipboardData: clipboard });

      expect(clipboard.getData('text/plain')).toBe('Origins');
      expect(clipboard.getData('text/html')).toContain('<h2');
    });

    test('pastes a copied block as a block after the one with the cursor', async () => {
      const { body, lastMarkdown } = await renderBodyEditor('## Origins\n\nSome text');
      placeCursor(body, 3);
      const clipboard = makeClipboard();
      fireEvent.copy(body, { clipboardData: clipboard });
      placeCursor(body, 14);

      fireEvent.paste(body, { clipboardData: clipboard });

      expect(lastMarkdown()).toBe('## Origins\n\nSome text\n\n## Origins');
    });

    test('pastes a copied block in place of the empty paragraph with the cursor', async () => {
      const { body } = await renderBodyEditor('## Origins\n\nSome text');
      placeCursor(body, 3);
      const clipboard = makeClipboard();
      fireEvent.copy(body, { clipboardData: clipboard });
      selectText(body, 10, 19);
      await userEvent.keyboard('{Backspace}');

      fireEvent.paste(body, { clipboardData: clipboard });

      expect(marginLabels(body)).toEqual(['Heading 2', 'Heading 2', 'Paragraph 1']);
    });

    test('copies only the selected text when text is selected, which pastes inside the block', async () => {
      const { body, lastMarkdown } = await renderBodyEditor('## Origins\n\nSome text');
      selectText(body, 1, 8);
      const clipboard = makeClipboard();
      fireEvent.copy(body, { clipboardData: clipboard });
      placeCursor(body, 19);

      fireEvent.paste(body, { clipboardData: clipboard });

      expect(lastMarkdown()).toBe('## Origins\n\nSome textOrigins');
    });
  });

  describe('the toolbar over selected text', () => {
    test('makes the selected text bold, and shows Bold as pressed', async () => {
      const { body, lastMarkdown } = await renderBodyEditor('Need and aspiration');
      selectText(body, 1, 5);

      await userEvent.click(await screen.findByRole('button', { name: 'Bold' }));

      expect(lastMarkdown()).toBe('**Need** and aspiration');
      expect(screen.getByRole('button', { name: 'Bold' }).getAttribute('aria-pressed')).toBe('true');
    });

    test('turns the block of the selected text into the type chosen in its menu', async () => {
      const { body, lastMarkdown } = await renderBodyEditor('Origins');
      selectText(body, 1, 8);

      await userEvent.click(await screen.findByRole('button', { name: /Paragraph/ }));
      await userEvent.click(screen.getByRole('menuitem', { name: 'Heading 3' }));

      expect(lastMarkdown()).toBe('### Origins');
    });

    test('links the selected text to the typed address', async () => {
      const { body, lastMarkdown } = await renderBodyEditor('Read the book');
      selectText(body, 10, 14);

      await userEvent.click(await screen.findByRole('button', { name: 'Link' }));
      await userEvent.type(screen.getByRole('textbox', { name: 'Link address' }), 'https://openlibrary.org{Enter}');

      expect(lastMarkdown()).toBe('Read the [book](https://openlibrary.org)');
    });

    test("refuses an address that isn't http or https, and leaves the text unlinked", async () => {
      const { body, lastMarkdown } = await renderBodyEditor('Read the book');
      selectText(body, 10, 14);

      await userEvent.click(await screen.findByRole('button', { name: 'Link' }));
      await userEvent.type(screen.getByRole('textbox', { name: 'Link address' }), 'javascript:alert(1){Enter}');

      screen.getByText('Enter an address that starts with https:// or http://');
      expect(lastMarkdown()).toBe('Read the book');
    });
  });
});
