import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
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
  const { editor } = body as HTMLElement & { editor: Editor };
  act(() => {
    editor.commands.setTextSelection({ from, to });
  });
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

      screen.getByText('Enter an address that starts with https://');
      expect(lastMarkdown()).toBe('Read the book');
    });
  });
});
