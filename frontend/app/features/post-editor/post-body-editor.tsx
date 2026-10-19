import type { Editor } from '@tiptap/core';
import { Focus, Placeholder } from '@tiptap/extensions';
import { Markdown } from '@tiptap/markdown';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { BlockLabels } from './block-labels';
import { HEADING_LEVELS } from './block-types';
import { FormatToolbar } from './format-toolbar';
import { SlashCommand } from './slash-command';

export type BodyChange = { markdown: string; wordCount: number };

type PostBodyEditorProps = {
  initialMarkdown: string;
  onChange: (change: BodyChange) => void;
  isFocusMode: boolean;
};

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
}

function countWords(text: string) {
  return text.split(/\s+/).filter(Boolean).length;
}
