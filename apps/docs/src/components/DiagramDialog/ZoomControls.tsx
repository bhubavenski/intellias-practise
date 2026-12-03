import type {ReactNode} from 'react';
import {translate} from '@docusaurus/Translate';
import {useControls} from 'react-zoom-pan-pinch';

import styles from './styles.module.css';

export default function ZoomControls(): ReactNode {
  const {zoomIn, zoomOut, resetTransform} = useControls();
  const zoomInLabel = translate({
    id: 'theme.diagramDialog.zoomIn',
    message: 'Увеличи',
    description: 'The button that zooms into a diagram opened on the whole screen',
  });
  const zoomOutLabel = translate({
    id: 'theme.diagramDialog.zoomOut',
    message: 'Намали',
    description: 'The button that zooms out of a diagram opened on the whole screen',
  });
  const resetLabel = translate({
    id: 'theme.diagramDialog.reset',
    message: 'Цялата диаграма',
    description: 'The button that shows the whole diagram again, at its starting size',
  });

  return (
    <div className={styles.controls}>
      <button
        type="button"
        className="button button--secondary button--sm"
        aria-label={zoomInLabel}
        title={zoomInLabel}
        onClick={zoomInOneStep}>
        +
      </button>
      <button
        type="button"
        className="button button--secondary button--sm"
        aria-label={zoomOutLabel}
        title={zoomOutLabel}
        onClick={zoomOutOneStep}>
        −
      </button>
      <button type="button" className="button button--secondary button--sm" onClick={showWholeDiagram}>
        {resetLabel}
      </button>
    </div>
  );

  // The controls take the step as their first argument, so they can't be the click handlers
  // themselves: the click event would become the step.
  function zoomInOneStep() {
    void zoomIn();
  }

  function zoomOutOneStep() {
    void zoomOut();
  }

  function showWholeDiagram() {
    void resetTransform();
  }
}
