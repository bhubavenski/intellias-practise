import type { Editor } from '@tiptap/core';
import { Focus, Placeholder } from '@tiptap/extensions';
import { Markdown } from '@tiptap/markdown';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { useEffect } from 'react';
import { BlockClipboard } from './block-clipboard';
import { BlockLabels } from './block-labels';
import { HEADING_LEVELS } from './block-types';
import { FormatToolbar } from './format-toolbar';
import { SelectAllInBlock } from './select-all-in-block';
import { SlashCommand } from './slash-command';

const EXTENSIONS = [
  StarterKit.configure({
    heading: { levels: [...HEADING_LEVELS] },
    underline: false,
    link: { openOnClick: false, autolink: true, defaultProtocol: 'https' },
  }),
  Markdown,
  Placeholder.configure({ placeholder: 'Write your post. Type / for headings, lists and more.' }),
  Focus.configure({ className: 'is-current-block', mode: 'shallowest' }),
  BlockLabels,
  SlashCommand,
  SelectAllInBlock,
  BlockClipboard,
];

/** The post's body, written as rich text and kept as Markdown. */
export function PostBodyEditor({ initialMarkdown, onChange, isFocusMode }: PostBodyEditorProps) {
  const editor = useEditor({
    extensions: EXTENSIONS,
    content: initialMarkdown,
    contentType: 'markdown',
    immediatelyRender: false,
    onCreate: reportChange,
    onUpdate: reportChange,
    editorProps: {
      attributes: {
        'aria-label': 'Body',
        'aria-multiline': 'true',
        role: 'textbox',
        class: 'post-body-editor outline-none',
      },
    },
  });
  useEffect(selectBodyOnModAOutsideFields, [editor]);
  const focusModeClass = isFocusMode ? 'is-focus-mode' : '';

  return (
    <div className={focusModeClass}>
      {editor && <FormatToolbar editor={editor} />}
      <EditorContent editor={editor} />
    </div>
  );

  function reportChange({ editor: changed }: { editor: Editor }) {
    onChange({ markdown: changed.getMarkdown(), wordCount: countWords(changed.getText()) });
  }

  /** With the focus in no field of the page, Ctrl/Cmd+A selects the whole body. */
  function selectBodyOnModAOutsideFields() {
    if (!editor) return;

    const shownEditor = editor;
    document.addEventListener('keydown', selectBodyOnShortcut);
    return () => document.removeEventListener('keydown', selectBodyOnShortcut);

    function selectBodyOnShortcut(event: KeyboardEvent) {
      const isModA = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'a';
      const isEditorHidden = shownEditor.view.dom.closest('[hidden]') !== null;
      if (!isModA || isInField(document.activeElement) || isEditorHidden) return;

      event.preventDefault();
      shownEditor.chain().focus().selectAll().run();
    }
  }
}

function isInField(element: Element | null) {
  return element?.closest('input, textarea, select, [contenteditable="true"]') != null;
}

function countWords(text: string) {
  return text.split(/\s+/).filter(Boolean).length;
}

export type BodyChange = { markdown: string; wordCount: number };

type PostBodyEditorProps = {
  initialMarkdown: string;
  onChange: (change: BodyChange) => void;
  isFocusMode: boolean;
};
