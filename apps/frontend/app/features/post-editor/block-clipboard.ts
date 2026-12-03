import { Extension } from '@tiptap/core';
import { Fragment, Slice, type Node } from '@tiptap/pm/model';
import { Plugin, PluginKey, Selection, type EditorState } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import { err, ok, Result } from 'neverthrow';

/** The clipboard type that marks a copied block, which pastes as a block. */
const BLOCK_TYPE = 'application/x-library-community-block';

/**
 * Copying with no text selected copies the whole block with the cursor, and pasting it puts it
 * after the block with the cursor, or in place of an empty paragraph. Anything else pasted in a
 * block stays in it as plain text: its lines become line breaks, except in a code block, which
 * keeps them as they are.
 */
export const BlockClipboard = Extension.create({
  name: 'blockClipboard',
  // Before the code block's paste handler, which makes a new code block of code from VS Code.
  priority: 200,

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('blockClipboard'),
        props: { handleDOMEvents: { copy: copyBlock }, handlePaste: paste },
      }),
    ];
  },
});

function copyBlock(view: EditorView, event: ClipboardEvent) {
  const { selection } = view.state;
  const isInBlock = selection.$from.depth > 0;
  if (!selection.empty || !isInBlock || !event.clipboardData) return false;

  const block = selection.$from.node(1);
  const { dom, text } = view.serializeForClipboard(new Slice(Fragment.from(block), 0, 0));
  event.preventDefault();
  event.clipboardData.clearData();
  event.clipboardData.setData('text/html', dom.innerHTML);
  event.clipboardData.setData('text/plain', text);
  event.clipboardData.setData(BLOCK_TYPE, JSON.stringify(block.toJSON()));
  return true;
}

function paste(view: EditorView, event: ClipboardEvent) {
  const data = event.clipboardData;
  if (!data) return false;

  const copiedBlock = data.getData(BLOCK_TYPE);
  if (copiedBlock) return pasteBlock(view, copiedBlock);
  return pasteAsPlainText(view, data.getData('text/plain'));
}

/** A block that doesn't fit this editor, e.g. copied from a newer version of it, pastes as usual. */
function pasteBlock(view: EditorView, copiedBlock: string) {
  const parsed = parseBlock(view.state, copiedBlock);
  if (parsed.isErr()) return false;

  const block = parsed.value;
  const { tr, selection } = view.state;
  const { $from } = selection;
  if ($from.depth === 0) {
    tr.replaceSelectionWith(block);
  } else {
    const current = $from.node(1);
    const currentStart = $from.before(1);
    const currentEnd = $from.after(1);
    const isEmptyParagraph = current.type.name === 'paragraph' && current.content.size === 0;
    const blockStart = isEmptyParagraph ? currentStart : currentEnd;
    if (isEmptyParagraph) tr.replaceWith(currentStart, currentEnd, block);
    else tr.insert(currentEnd, block);
    tr.setSelection(Selection.near(tr.doc.resolve(blockStart + block.nodeSize), -1));
  }
  view.dispatch(tr.scrollIntoView());
  return true;
}

function parseBlock(state: EditorState, copiedBlock: string): Result<Node, unknown> {
  return Result.fromThrowable(
    () => state.schema.nodeFromJSON(JSON.parse(copiedBlock)),
    (error) => error
  )().andThen((node) => (node.isBlock ? ok(node) : err('not a block')));
}

function pasteAsPlainText(view: EditorView, text: string) {
  const { state } = view;
  const { $from } = state.selection;
  if (!$from.parent.isTextblock || text === '') return false;

  if ($from.parent.type.spec.code) {
    view.dispatch(state.tr.insertText(text.replace(/\r\n?/g, '\n')).scrollIntoView());
    return true;
  }

  const { schema } = state;
  const lines = text.split(/\r\n?|\n/).filter((line) => line.trim() !== '');
  const inline = lines.flatMap((line, index) =>
    index === 0 ? [schema.text(line)] : [schema.nodes.hardBreak.create(), schema.text(line)]
  );
  view.dispatch(state.tr.replaceSelection(new Slice(Fragment.from(inline), 0, 0)).scrollIntoView());
  return true;
}
