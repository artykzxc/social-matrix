
import type * as THREE from 'three';

export type ThreeSceneVariant =
  | 'genesis'
  | 'network'
  | 'convergence';

export interface ThreeComposition {
  group: THREE.Group;

  update(
    delta: number,
    elapsed: number,
  ): void;
}
