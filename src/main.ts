import { mountLazyScientificScenes } from './graphics/three/LazyScientificScenes';

import 'reveal.js/reset.css';
import 'reveal.js/reveal.css';

import './styles/main.scss';
import { mountScientificMotion } from './animations/ScientificMotion';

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

import { ResearchSimulator }
  from './visualizations/ResearchSimulator';

import { KnowledgeChallenge }
  from './interactions/KnowledgeChallenge';

// ============================================================================
// SOCIAL MATRIX — APPLICATION BOOTSTRAP
// ============================================================================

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

// CORE

const engine = new PresentationEngine();

const orientation = new OrientationController();

// SCIENTIFIC MODULES

const networks = new NetworkVisualizations();

const organizations = new OrganizationVisualizations();

const research = new ResearchSimulator();

const challenge = new KnowledgeChallenge();

// INITIALIZATION

orientation.initialize();

networks.initialize();

organizations.initialize();

mountScientificMotion();
const destroyLazyScientificScenes = mountLazyScientificScenes();

research.initialize();

challenge.initialize();

engine.initialize().catch(error => {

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

// HOT MODULE REPLACEMENT

if (import.meta.hot) {

  import.meta.hot.dispose(() => {
    destroyLazyScientificScenes();

    challenge.destroy();

    research.destroy();

    organizations.destroy();

    networks.destroy();

    orientation.destroy();

    engine.destroy();
  });
}
