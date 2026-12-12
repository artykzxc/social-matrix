
export type AmbientThemeName =
  | 'genesis'
  | 'groups'
  | 'networks'
  | 'organizations'
  | 'research'
  | 'convergence';

export type RGB = [number, number, number];

export type AmbientGeometry =
  | 'orbits'
  | 'organic'
  | 'network'
  | 'structure'
  | 'waves'
  | 'spiral';

export interface AmbientTheme {
  primary: RGB;
  secondary: RGB;
  geometry: AmbientGeometry;
  intensity: number;
  speed: number;
}

export interface AmbientParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  opacity: number;
  phase: number;
  colorMix: number;
}

export interface AmbientPointer {
  x: number;
  y: number;
}
