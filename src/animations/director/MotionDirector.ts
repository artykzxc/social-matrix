
export interface MotionDirection {
  name: string;
  color: string;
  duration: number;
  stagger: number;
  distance: number;
  scale: number;
  ease: string;
  visualDelay: number;
  transitionDuration: number;
  transitionIntensity: number;
}

const DIRECTIONS = {

  genesis: {
    name: 'GENESIS',
    color: '#38bdf8',
    duration: 1.35,
    stagger: 0.18,
    distance: 42,
    scale: 0.94,
    ease: 'expo.out',
    visualDelay: 0.15,
    transitionDuration: 1.75,
    transitionIntensity: 0.42,
  },

  organic: {
    name: 'ORGANIC',
    color: '#38bdf8',
    duration: 0.95,
    stagger: 0.12,
    distance: 28,
    scale: 0.97,
    ease: 'power3.out',
    visualDelay: 0.12,
    transitionDuration: 1.60,
    transitionIntensity: 0.34,
  },

  network: {
    name: 'NETWORK',
    color: '#8b5cf6',
    duration: 0.85,
    stagger: 0.09,
    distance: 24,
    scale: 0.95,
    ease: 'power4.out',
    visualDelay: 0.08,
    transitionDuration: 1.55,
    transitionIntensity: 0.38,
  },

  structure: {
    name: 'STRUCTURE',
    color: '#2dd4bf',
    duration: 0.9,
    stagger: 0.14,
    distance: 32,
    scale: 0.98,
    ease: 'power3.out',
    visualDelay: 0.15,
    transitionDuration: 1.65,
    transitionIntensity: 0.36,
  },

  laboratory: {
    name: 'LABORATORY',
    color: '#fbbf24',
    duration: 0.65,
    stagger: 0.075,
    distance: 16,
    scale: 0.98,
    ease: 'power2.out',
    visualDelay: 0.05,
    transitionDuration: 1.50,
    transitionIntensity: 0.24,
  },

  convergence: {
    name: 'CONVERGENCE',
    color: '#f472b6',
    duration: 1.45,
    stagger: 0.18,
    distance: 38,
    scale: 0.92,
    ease: 'expo.out',
    visualDelay: 0.2,
    transitionDuration: 1.80,
    transitionIntensity: 0.42,
  },

} satisfies Record<string, MotionDirection>;

export class MotionDirector {

  static resolve(
    slide: HTMLElement,
  ): MotionDirection {

    const slides = Array.from(
      document.querySelectorAll(
        '.reveal .slides > section',
      ),
    );

    const index = slides.indexOf(slide);

    if (index === 0) {
      return DIRECTIONS.genesis;
    }

    if (
      index >= 0 &&
      index === slides.length - 1
    ) {
      return DIRECTIONS.convergence;
    }

    switch (slide.dataset.module) {

      case 'networks':
        return DIRECTIONS.network;

      case 'organizations':
        return DIRECTIONS.structure;

      case 'research':
        return DIRECTIONS.laboratory;

      default:
        return DIRECTIONS.organic;
    }
  }
}
