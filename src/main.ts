
import 'reveal.js/reset.css';
import 'reveal.js/reveal.css';

import './styles/main.scss';

import {
  PresentationEngine,
} from './core/PresentationEngine';

import {
  OrientationController,
} from './components/OrientationController';

import {
  SlideRegistry,
} from './slides/SlideRegistry';

// Load scientific content before Reveal initialization

const registry = new SlideRegistry();

const slides = document.querySelector<HTMLElement>(
  '.reveal .slides',
);

if (slides) {
  const count = registry.mount(slides);

  console.info(
    `[SOCIAL MATRIX] Scientific content: ${count} slides`,
  );
}

// Initialize presentation engine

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

// Hot module replacement

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    orientation.destroy();
    engine.destroy();
  });
}
