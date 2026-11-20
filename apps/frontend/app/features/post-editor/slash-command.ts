import { Extension } from '@tiptap/core';
import { PluginKey } from '@tiptap/pm/state';
import { ReactRenderer } from '@tiptap/react';
import Suggestion, { type SuggestionProps } from '@tiptap/suggestion';
import { findBlockTypes, type BlockType } from './block-types';
import { SlashMenu, type SlashMenuHandle } from './slash-menu';

/**
 * Typing `/` at the start of a line or after a space lists the block types; the text after it
 * narrows the list (`/h2`), and choosing one replaces the command with that block.
 */
export const SlashCommand = Extension.create({
  name: 'slashCommand',

  addProseMirrorPlugins() {
    return [
      Suggestion<BlockType>({
        editor: this.editor,
        pluginKey: new PluginKey('slashCommand'),
        char: '/',
        allow: ({ state }) => !state.selection.$from.parent.type.spec.code,
        items: ({ query }) => findBlockTypes(query),
        command: ({ editor, range, props: blockType }) =>
          blockType.apply(editor.chain().focus().deleteRange(range)).run(),
        render: renderSlashMenu,
      }),
    ];
  },
});

function renderSlashMenu() {
  let menu: ReactRenderer<SlashMenuHandle, SuggestionProps<BlockType>> | undefined;
  let unmount: (() => void) | undefined;

  return {
    onStart(props: SuggestionProps<BlockType>) {
      menu = new ReactRenderer(SlashMenu, { props, editor: props.editor });
      unmount = props.mount(menu.element);
    },
    onUpdate(props: SuggestionProps<BlockType>) {
      menu?.updateProps(props);
    },
    onKeyDown({ event }: { event: KeyboardEvent }) {
      return menu?.ref?.onKeyDown(event) ?? false;
    },
    onExit() {
      unmount?.();
      menu?.destroy();
    },
  };
}
