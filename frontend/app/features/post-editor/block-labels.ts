import { Extension } from '@tiptap/core';
import { Plugin, PluginKey, type EditorState } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { blockLabel } from './block-types';

/** Puts each top-level block's name in its `data-block-label`, which the margin shows. */
export const BlockLabels = Extension.create({
  name: 'blockLabels',

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('blockLabels'),
        props: { decorations: labelDecorations },
      }),
    ];
  },
});

function labelDecorations(state: EditorState) {
  const decorations: Decoration[] = [];
  let paragraphNumber = 0;
  state.doc.forEach((node, offset) => {
    if (node.type.name === 'paragraph') paragraphNumber += 1;
    const label = blockLabel(node, paragraphNumber);
    decorations.push(Decoration.node(offset, offset + node.nodeSize, { 'data-block-label': label }));
  });

  return DecorationSet.create(state.doc, decorations);
}
