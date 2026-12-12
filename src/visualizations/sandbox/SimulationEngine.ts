
import type {
  SandboxNetwork,
  SimulationState,
} from './types';

import { SeededRandom } from './NetworkGenerator';

export class SimulationEngine {
  static readonly MAX_ROUNDS = 30;

  static create(
    network: SandboxNetwork,
    source = 0,
  ): SimulationState {
    return {
      source,
      round: 0,
      reached: [source],
      history: [1],
      randomState: network.config.seed >>> 0,
    };
  }

  static step(
    network: SandboxNetwork,
    state: SimulationState,
    probability: number,
  ): SimulationState {
    if (
      state.round >= this.MAX_ROUNDS ||
      state.reached.length === network.nodes.length ||
      probability <= 0
    ) {
      return state;
    }

    const random = new SeededRandom(state.randomState);

    const previous = new Set(state.reached);
    const reached = new Set(previous);

    for (const edge of network.edges) {
      const a = previous.has(edge.source);
      const b = previous.has(edge.target);

      if (a === b) continue;

      const target = a ? edge.target : edge.source;

      if (random.next() < probability / 100) {
        reached.add(target);
      }
    }

    return {
      source: state.source,
      round: state.round + 1,
      reached: [...reached],
      history: [...state.history, reached.size],
      randomState: random.state,
    };
  }
}
