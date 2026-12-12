
import {
  DEFAULT_CONFIG,
  type NetworkConfig,
  type SandboxNetwork,
  type SandboxEdge,
} from './types';

export class SeededRandom {
  constructor(public state: number) {}

  next(): number {
    this.state = (this.state + 0x6D2B79F5) >>> 0;

    let t = this.state;

    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);

    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
}

export const SCENARIOS: Record<string, NetworkConfig> = {
  balanced: {
    ...DEFAULT_CONFIG,
  },

  isolated: {
    count: 36,
    groups: 3,
    cohesion: 70,
    bridges: 0,
    seed: 2026,
  },

  integrated: {
    count: 36,
    groups: 3,
    cohesion: 65,
    bridges: 20,
    seed: 2026,
  },

  fragmented: {
    count: 48,
    groups: 5,
    cohesion: 8,
    bridges: 1,
    seed: 2026,
  },
};

export class NetworkGenerator {
  static generate(config: NetworkConfig): SandboxNetwork {
    const random = new SeededRandom(config.seed);

    const nodes = Array.from(
      { length: config.count },
      (_, id) => ({
        id,
        group: id % config.groups,
      }),
    );

    const edges: SandboxEdge[] = [];

    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const probability =
          nodes[i].group === nodes[j].group
            ? config.cohesion
            : config.bridges;

        if (random.next() < probability / 100) {
          edges.push({
            source: i,
            target: j,
          });
        }
      }
    }

    return {
      config: { ...config },
      nodes,
      edges,
    };
  }
}
