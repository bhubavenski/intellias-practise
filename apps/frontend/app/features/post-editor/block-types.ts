import type { ChainedCommands, Editor } from '@tiptap/core';
import type { Node } from '@tiptap/pm/model';

export const HEADING_LEVELS = [1, 2, 3, 4] as const;

const HEADINGS: BlockType[] = HEADING_LEVELS.map((level) => ({
  name: `Heading ${level}`,
  keywords: [`h${level}`],
  isActive: (editor) => editor.isActive('heading', { level }),
  apply: (chain) => chain.clearNodes().setHeading({ level }),
}));

export const BLOCK_TYPES: BlockType[] = [
  {
    name: 'Paragraph',
    keywords: ['p', 'text'],
    isActive: (editor) => editor.isActive('paragraph'),
    apply: (chain) => chain.clearNodes(),
  },
  ...HEADINGS,
  {
    name: 'Bullet list',
    keywords: ['ul', 'list'],
    isActive: (editor) => editor.isActive('bulletList'),
    apply: (chain) => chain.clearNodes().toggleBulletList(),
  },
  {
    name: 'Numbered list',
    keywords: ['ol', 'list'],
    isActive: (editor) => editor.isActive('orderedList'),
    apply: (chain) => chain.clearNodes().toggleOrderedList(),
  },
  {
    name: 'Quote',
    keywords: ['blockquote'],
    isActive: (editor) => editor.isActive('blockquote'),
    apply: (chain) => chain.clearNodes().toggleBlockquote(),
  },
  {
    name: 'Code',
    keywords: ['pre'],
    isActive: (editor) => editor.isActive('codeBlock'),
    apply: (chain) => chain.clearNodes().toggleCodeBlock(),
  },
  {
    name: 'Divider',
    keywords: ['hr', 'line'],
    isActive: () => false,
    apply: (chain) => chain.setHorizontalRule(),
  },
];

/** The types whose name or a keyword starts with `query`, ignoring case. */
export function findBlockTypes(query: string): BlockType[] {
  const normalizedQuery = query.toLowerCase();

  return BLOCK_TYPES.filter((blockType) =>
    [blockType.name, ...blockType.keywords].some((word) =>
      word.toLowerCase().startsWith(normalizedQuery)
    )
  );
}

/** How the margin names a top-level block, counting the paragraphs up to it. */
export function blockLabel(node: Node, paragraphNumber: number): string {
  switch (node.type.name) {
    case 'paragraph':
      return `Paragraph ${paragraphNumber}`;
    case 'heading':
      return `Heading ${node.attrs.level}`;
    case 'bulletList':
      return 'Bullet list';
    case 'orderedList':
      return 'Numbered list';
    case 'blockquote':
      return 'Quote';
    case 'codeBlock':
      return 'Code';
    case 'horizontalRule':
      return 'Divider';
    default:
      return '';
  }
}

export type BlockType = {
  name: string;
  /** What a slash command matches besides the name, e.g. `h2`. */
  keywords: string[];
  isActive: (editor: Editor) => boolean;
  /** Turns the block with the cursor into this type, lifting it out of a list or a quote first. */
  apply: (chain: ChainedCommands) => ChainedCommands;
};
