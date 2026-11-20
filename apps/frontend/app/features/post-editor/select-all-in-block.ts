import { Extension, type Editor } from '@tiptap/core';

/**
 * Ctrl/Cmd+A selects the text of the block with the cursor. Pressed again, or when the selection
 * isn't inside one block, it selects the whole body.
 */
export const SelectAllInBlock = Extension.create({
  name: 'selectAllInBlock',

  addKeyboardShortcuts() {
    return { 'Mod-a': () => selectBlockOrBody(this.editor) };
  },
});

function selectBlockOrBody(editor: Editor) {
  const { selection } = editor.state;
  const { $from, $to } = selection;
  const isInOneTextblock = $from.parent.isTextblock && $from.sameParent($to);
  const blockStart = $from.start();
  const blockEnd = $from.end();
  const isBlockSelected = selection.from === blockStart && selection.to === blockEnd;

  if (isInOneTextblock && !isBlockSelected) {
    return editor.commands.setTextSelection({ from: blockStart, to: blockEnd });
  }
  return editor.commands.selectAll();
}
