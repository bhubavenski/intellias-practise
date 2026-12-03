import { Menu, MenuButton, MenuItem, MenuItems } from '@headlessui/react';
import {
  BoldIcon,
  ChevronDownIcon,
  CodeBracketIcon,
  EllipsisHorizontalIcon,
  ItalicIcon,
  LinkIcon,
  StrikethroughIcon,
} from '@heroicons/react/24/outline';
import type { Editor } from '@tiptap/core';
import { useEditorState } from '@tiptap/react';
import { BubbleMenu } from '@tiptap/react/menus';
import { useEffect, useState } from 'react';
import { BLOCK_TYPES, type BlockType } from './block-types';
import { LinkForm } from './link-form';
import { ToolbarButton } from './toolbar-button';

/** Shows over selected text: the type of its block, then the marks for the text. */
export function FormatToolbar({ editor }: FormatToolbarProps) {
  const [isEditingLink, setIsEditingLink] = useState(false);
  const { blockName, isBold, isItalic, isLink, isStrike, isCode, linkUrl } = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      blockName: BLOCK_TYPES.find((blockType) => blockType.isActive(current))?.name ?? 'Paragraph',
      isBold: current.isActive('bold'),
      isItalic: current.isActive('italic'),
      isLink: current.isActive('link'),
      isStrike: current.isActive('strike'),
      isCode: current.isActive('code'),
      linkUrl: String(current.getAttributes('link').href ?? ''),
    }),
  });
  useEffect(editLinkOnModK, [editor]);

  return (
    <BubbleMenu
      editor={editor}
      options={{ placement: 'top', offset: 10, onHide: stopEditingLink }}
      className="z-50 flex items-center gap-1 rounded-2xl bg-editor-toolbar px-3 py-2 font-sans text-white shadow-card"
    >
      {isEditingLink ? (
        <LinkForm initialUrl={linkUrl} onSave={saveLink} onCancel={stopEditingLink} />
      ) : (
        <>
          <Menu as="div" className="relative">
            <MenuButton className="flex h-9 cursor-pointer items-center gap-2 rounded-lg px-2 font-editor-serif text-lg text-white/85 hover:text-white">
              {blockName}
              <ChevronDownIcon className="size-4" />
            </MenuButton>
            <MenuItems className="absolute top-full left-0 z-10 mt-3 w-48 rounded-xl border border-line bg-white p-1 text-sm text-ink-700 shadow-card focus:outline-none">
              {BLOCK_TYPES.map((blockType) => (
                <MenuItem key={blockType.name}>
                  <button
                    type="button"
                    onClick={() => applyBlockType(blockType)}
                    className="block w-full cursor-pointer rounded-lg px-3 py-2 text-left data-focus:bg-editor-active data-focus:text-editor-accent"
                  >
                    {blockType.name}
                  </button>
                </MenuItem>
              ))}
            </MenuItems>
          </Menu>
          <span aria-hidden className="mx-2 h-6 w-px bg-white/20" />
          <ToolbarButton label="Bold" isActive={isBold} onClick={toggleBold}>
            <BoldIcon className="size-4" />
          </ToolbarButton>
          <ToolbarButton label="Italic" isActive={isItalic} onClick={toggleItalic}>
            <ItalicIcon className="size-4" />
          </ToolbarButton>
          <ToolbarButton label="Link" isActive={isLink} onClick={startEditingLink}>
            <LinkIcon className="size-4" />
          </ToolbarButton>
          <span aria-hidden className="mx-2 h-6 w-px bg-white/20" />
          <Menu as="div" className="relative">
            <MenuButton
              aria-label="More formats"
              className="grid size-9 cursor-pointer place-items-center rounded-lg text-white/85 hover:text-white"
            >
              <EllipsisHorizontalIcon className="size-6" />
            </MenuButton>
            <MenuItems className="absolute top-full right-0 z-10 mt-3 w-48 rounded-xl border border-line bg-white p-1 text-sm text-ink-700 shadow-card focus:outline-none">
              <MenuItem>
                <button
                  type="button"
                  aria-pressed={isStrike}
                  onClick={toggleStrike}
                  className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 data-focus:bg-editor-active aria-pressed:text-editor-accent"
                >
                  <StrikethroughIcon className="size-4" />
                  Strikethrough
                </button>
              </MenuItem>
              <MenuItem>
                <button
                  type="button"
                  aria-pressed={isCode}
                  onClick={toggleCode}
                  className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 data-focus:bg-editor-active aria-pressed:text-editor-accent"
                >
                  <CodeBracketIcon className="size-4" />
                  Inline code
                </button>
              </MenuItem>
            </MenuItems>
          </Menu>
        </>
      )}
    </BubbleMenu>
  );

  function applyBlockType(blockType: BlockType) {
    blockType.apply(editor.chain().focus()).run();
  }

  function toggleBold() {
    editor.chain().focus().toggleBold().run();
  }

  function toggleItalic() {
    editor.chain().focus().toggleItalic().run();
  }

  function toggleStrike() {
    editor.chain().focus().toggleStrike().run();
  }

  function toggleCode() {
    editor.chain().focus().toggleCode().run();
  }

  function startEditingLink() {
    setIsEditingLink(true);
  }

  function stopEditingLink() {
    setIsEditingLink(false);
  }

  /** An empty URL takes the link off the text. */
  function saveLink(url: string) {
    const chain = editor.chain().focus().extendMarkRange('link');
    if (url === '') chain.unsetLink().run();
    else chain.setLink({ href: url }).run();
    setIsEditingLink(false);
  }

  function editLinkOnModK() {
    const editorElement = editor.view.dom;
    editorElement.addEventListener('keydown', editLinkOnShortcut);

    return () => editorElement.removeEventListener('keydown', editLinkOnShortcut);
  }

  function editLinkOnShortcut(event: KeyboardEvent) {
    const isModK = (event.metaKey || event.ctrlKey) && event.key === 'k';
    if (!isModK || editor.state.selection.empty) return;

    event.preventDefault();
    setIsEditingLink(true);
  }
}

type FormatToolbarProps = { editor: Editor };
