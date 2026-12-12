
import type {
  ThreeComposition,
  ThreeSceneVariant,
} from './types';

import { createGenesisScene }
  from './GenesisScene';

import { createNetworkScene }
  from './NetworkScene';

import { createConvergenceScene }
  from './ConvergenceScene';

export function createThreeComposition(

  variant: ThreeSceneVariant,

  particleCount: number,

): ThreeComposition {

  switch (variant) {

    case 'genesis':
      return createGenesisScene(
        particleCount,
      );

    case 'convergence':
      return createConvergenceScene(
        particleCount,
      );

    case 'network':
    default:
      return createNetworkScene(
        particleCount,
      );
  }
}
