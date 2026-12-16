
import type {
  AmbientTheme,
  AmbientThemeName,
} from './types';

export const AMBIENT_THEMES: Record<
  AmbientThemeName,
  AmbientTheme
> = {
  genesis: {
    primary: [56, 189, 248],
    secondary: [99, 102, 241],
    geometry: 'orbits',
    intensity: 0.38,
    speed: 0.42,
  },

  groups: {
    primary: [56, 189, 248],
    secondary: [45, 212, 191],
    geometry: 'organic',
    intensity: 0.55,
    speed: 0.55,
  },

  networks: {
    primary: [167, 139, 250],
    secondary: [99, 102, 241],
    geometry: 'network',
    intensity: 0.65,
    speed: 0.8,
  },

  organizations: {
    primary: [45, 212, 191],
    secondary: [56, 189, 248],
    geometry: 'structure',
    intensity: 0.55,
    speed: 0.45,
  },

  research: {
    primary: [251, 191, 36],
    secondary: [251, 146, 60],
    geometry: 'waves',
    intensity: 0.55,
    speed: 0.7,
  },

  convergence: {
    primary: [167, 139, 250],
    secondary: [244, 114, 182],
    geometry: 'spiral',
    intensity: 0.85,
    speed: 0.65,
  },
};

export function resolveAmbientTheme(
  slide: HTMLElement,
): AmbientThemeName {
  if (slide.dataset.threeScene === 'genesis') {
    return 'genesis';
  }

  if (slide.dataset.threeScene === 'convergence') {
    return 'convergence';
  }

  switch (slide.dataset.module) {
    case 'networks':
      return 'networks';

    case 'organizations':
      return 'organizations';

    case 'research':
      return 'research';

    default:
      return 'groups';
  }
}
