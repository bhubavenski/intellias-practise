import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

/** A body's words without their formatting, for a preview of the post. */
export function MarkdownText({ markdown }: { markdown: string }) {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} allowedElements={[]} unwrapDisallowed>
      {markdown}
    </ReactMarkdown>
  );
}
