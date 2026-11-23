import {useEffect, useRef, type ReactNode} from 'react';
import {translate} from '@docusaurus/Translate';
import {TransformComponent, TransformWrapper} from 'react-zoom-pan-pinch';

import ZoomControls from './ZoomControls';
import styles from './styles.module.css';

export default function DiagramDialog({children, onClose}: DiagramDialogProps): ReactNode {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeLabel = translate({
    id: 'theme.diagramDialog.close',
    message: 'Затвори',
    description: 'The button that closes a diagram opened on the whole screen',
  });

  useEffect(openAsModal, []);

  return (
    <dialog ref={dialogRef} className={styles.dialog} onClose={onClose}>
      <TransformWrapper minScale={0.5} maxScale={8} centerOnInit>
        <div className={styles.toolbar}>
          <ZoomControls />
          <button type="button" className="button button--secondary button--sm" onClick={close}>
            {closeLabel}
          </button>
        </div>
        <TransformComponent wrapperClass={styles.viewport} contentClass={styles.content}>
          {children}
        </TransformComponent>
      </TransformWrapper>
    </dialog>
  );

  function openAsModal() {
    const dialog = dialogRef.current;
    // React's strict mode runs the effect twice in development.
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }

  function close() {
    dialogRef.current?.close();
  }
}

type DiagramDialogProps = {
  children: ReactNode;
  onClose: () => void;
};
