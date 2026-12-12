
import 'reveal.js/reset.css';
import 'reveal.js/reveal.css';

import './styles/main.scss';

import { PresentationEngine }
  from './core/PresentationEngine';

import { OrientationController }
  from './components/OrientationController';

import { SlideRegistry }
  from './slides/SlideRegistry';

import { NetworkVisualizations }
  from './visualizations/NetworkVisualizations';

import { OrganizationVisualizations }
  from './visualizations/OrganizationVisualizations';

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

const engine = new PresentationEngine();

const orientation = new OrientationController();

const networks = new NetworkVisualizations();

const organizations = new OrganizationVisualizations();

orientation.initialize();

networks.initialize();

organizations.initialize();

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

    organizations.destroy();

    networks.destroy();

    orientation.destroy();

    engine.destroy();
  });
}
