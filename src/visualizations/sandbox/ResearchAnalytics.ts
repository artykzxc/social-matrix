
import type { SandboxNetwork } from './types';

export class ResearchAnalytics {
  static adjacency(network: SandboxNetwork) {
    const map = new Map<number, Set<number>>();

    network.nodes.forEach(node => {
      map.set(node.id, new Set());
    });

    network.edges.forEach(({ source, target }) => {
      map.get(source)?.add(target);
      map.get(target)?.add(source);
    });

    return map;
  }

  static distances(
    adjacency: Map<number, Set<number>>,
    source: number,
  ): Map<number, number> {
    const distances = new Map<number, number>([
      [source, 0],
    ]);

    const queue = [source];

    for (let i = 0; i < queue.length; i++) {
      const current = queue[i];

      for (const neighbor of adjacency.get(current) ?? []) {
        if (distances.has(neighbor)) continue;

        distances.set(
          neighbor,
          distances.get(current)! + 1,
        );

        queue.push(neighbor);
      }
    }

    return distances;
  }

  static calculate(network: SandboxNetwork) {
    const adjacency = this.adjacency(network);

    const n = network.nodes.length;
    const m = network.edges.length;

    const degrees = network.nodes.map(
      node => adjacency.get(node.id)?.size ?? 0,
    );

    const maxDegree = Math.max(0, ...degrees);

    const visited = new Set<number>();

    let components = 0;
    let largestComponent = 0;

    for (const node of network.nodes) {
      if (visited.has(node.id)) continue;

      components++;

      const component = this.distances(
        adjacency,
        node.id,
      );

      component.forEach((_, id) => visited.add(id));

      largestComponent = Math.max(
        largestComponent,
        component.size,
      );
    }

    let distanceSum = 0;
    let reachablePairs = 0;
    let diameter = 0;

    for (const node of network.nodes) {
      const distances = this.distances(
        adjacency,
        node.id,
      );

      distances.forEach((distance, target) => {
        if (target <= node.id) return;

        distanceSum += distance;
        reachablePairs++;

        diameter = Math.max(diameter, distance);
      });
    }

    const groups = new Map(
      network.nodes.map(node => [node.id, node.group]),
    );

    const bridges = network.edges.filter(
      edge =>
        groups.get(edge.source) !==
        groups.get(edge.target),
    ).length;

    return {
      nodes: n,
      edges: m,
      bridges,
      components,
      largestComponent,

      averageDegree: n ? 2 * m / n : 0,

      density: n > 1
        ? 200 * m / (n * (n - 1))
        : 0,

      centralization: n > 2
        ? 100 * degrees.reduce(
            (sum, degree) => sum + maxDegree - degree,
            0,
          ) / ((n - 1) * (n - 2))
        : 0,

      averageDistance: reachablePairs
        ? distanceSum / reachablePairs
        : null,

      diameter: components === 1
        ? diameter
        : null,

      degrees,
    };
  }
}
