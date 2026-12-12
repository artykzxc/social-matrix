
import 'reveal.js/reset.css';
import 'reveal.js/reveal.css';

import './styles/main.scss';

import { PresentationEngine } from './core/PresentationEngine';

const engine = new PresentationEngine();

engine.initialize().catch((error) => {
  console.error('[SOCIAL MATRIX] Initialization failed:', error);

  const status = document.getElementById('engine-status');

  if (status) {
    status.textContent = 'ENGINE INITIALIZATION FAILED';
  }
});

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    engine.destroy();
  });
}
