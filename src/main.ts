import { mountUniversityEcosystem3D } from './graphics/three/UniversityEcosystem3D';
import { mountOrganizationHierarchy3D } from './graphics/three/OrganizationHierarchy3D';
import { mountReferenceGroups3D } from './graphics/three/ReferenceGroups3D';
import { mountDualStructure3D } from './graphics/three/DualStructure3D';
import { mountWeakTies3D } from './graphics/three/WeakTies3D';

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
const destroyOrganizationHierarchy3D = mountOrganizationHierarchy3D();
const destroyUniversityEcosystem3D = mountUniversityEcosystem3D();

mountScientificMotion();
const destroyReferenceGroups3D = mountReferenceGroups3D();
const destroyDualStructure3D = mountDualStructure3D();
const destroyWeakTies3D = mountWeakTies3D();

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

    destroyDualStructure3D();
    challenge.destroy();

    research.destroy();

    destroyUniversityEcosystem3D();
    destroyOrganizationHierarchy3D();
    organizations.destroy();

    destroyWeakTies3D();
    networks.destroy();

    orientation.destroy();

    destroyReferenceGroups3D();
    engine.destroy();
  });
}
