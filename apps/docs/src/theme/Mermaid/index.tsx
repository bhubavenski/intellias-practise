import {useState, type ReactNode} from 'react';
import {translate} from '@docusaurus/Translate';
import type {WrapperProps} from '@docusaurus/types';
import Mermaid from '@theme-original/Mermaid';
import type MermaidType from '@theme/Mermaid';
import DiagramDialog from '@site/src/components/DiagramDialog';

import styles from './styles.module.css';

export default function MermaidWrapper(props: MermaidWrapperProps): ReactNode {
  const [isExpanded, setIsExpanded] = useState(false);
  const expandLabel = translate({
    id: 'theme.mermaid.expand',
    message: 'Уголеми',
    description: 'The button that opens a diagram on the whole screen',
  });

  return (
    <div>
      <div className={styles.toolbar}>
        <button type="button" className="button button--secondary button--sm" onClick={expand}>
          {expandLabel}
        </button>
      </div>
      <Mermaid {...props} />
      {isExpanded && (
        <DiagramDialog onClose={collapse}>
          <Mermaid {...props} />
        </DiagramDialog>
      )}
    </div>
  );

  function expand() {
    setIsExpanded(true);
  }

  function collapse() {
    setIsExpanded(false);
  }
}

type MermaidWrapperProps = WrapperProps<typeof MermaidType>;
