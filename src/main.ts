
import 'reveal.js/reset.css';
import 'reveal.js/reveal.css';

import './styles/main.scss';

import {
  PresentationEngine,
} from './core/PresentationEngine';

import {
  OrientationController,
} from './components/OrientationController';

const engine = new PresentationEngine();

const orientation = new OrientationController();

orientation.initialize();

engine.initialize().catch((error) => {
  console.error(
    '[SOCIAL MATRIX] Initialization failed:',
    error,
  );

  const status = document.getElementById(
    'engine-status',
  );

  if (status) {
    status.textContent = 'ENGINE FAILED';
  }
});

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    orientation.destroy();
    engine.destroy();
  });
}
