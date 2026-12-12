
import * as d3 from 'd3';

interface ResearchNode extends d3.SimulationNodeDatum {
  id: number;
  group: number;
}

interface ResearchLink
  extends d3.SimulationLinkDatum<ResearchNode> {
  source: number | ResearchNode;
  target: number | ResearchNode;
}

const COLORS = [
  '#38bdf8',
  '#8b5cf6',
  '#2dd4bf',
  '#fbbf24',
  '#f472b6',
];

export class ResearchSimulator {
  private controller: AbortController | null = null;

  private simulation:
    d3.Simulation<ResearchNode, ResearchLink> | null = null;

  initialize(): void {
    this.destroy();

    this.controller = new AbortController();

    const controls = [
      ['research-nodes', false],
      ['research-probability', true],
      ['research-groups', false],
      ['research-bridges', true],
    ] as const;

    controls.forEach(([id, percentage]) => {
      const input =
        document.getElementById(id) as HTMLInputElement | null;

      if (!input) return;

      const update = () => {
        this.setText(
          `${id}-value`,
          input.value + (percentage ? '%' : ''),
        );
      };

      input.addEventListener('input', update, {
        signal: this.controller?.signal,
      });

      update();
    });

    document.getElementById('research-generate')
      ?.addEventListener('click', () => {
        this.generate();
      }, {
        signal: this.controller.signal,
      });

    this.generate();
  }

  private read(id: string, fallback: number): number {
    const input =
      document.getElementById(id) as HTMLInputElement | null;

    const value = input ? Number(input.value) : fallback;

    return Number.isFinite(value) ? value : fallback;
  }

  private generate(): void {
    const container =
      document.getElementById('research-network');

    if (!container) return;

    this.simulation?.stop();

    container.replaceChildren();

    const count = this.read('research-nodes', 36);

    const groupCount = this.read('research-groups', 3);

    const probability =
      this.read('research-probability', 30) / 100;

    const bridgeProbability =
      this.read('research-bridges', 5) / 100;

    const nodes: ResearchNode[] = Array.from(
      { length: count },
      (_, id) => ({
        id,
        group: id % groupCount,
      }),
    );

    const links: ResearchLink[] = [];

    const adjacency: number[][] = Array.from(
      { length: count },
      () => [],
    );

    for (let i = 0; i < count; i++) {
      for (let j = i + 1; j < count; j++) {

        const sameGroup =
          nodes[i].group === nodes[j].group;

        const chance = sameGroup
          ? probability
          : bridgeProbability;

        if (Math.random() < chance) {
          links.push({
            source: i,
            target: j,
          });

          adjacency[i].push(j);
          adjacency[j].push(i);
        }
      }
    }

    const edgeCount = links.length;

    this.setText(
      'research-edge-count',
      String(edgeCount),
    );

    this.setText(
      'research-average',
      (2 * edgeCount / count).toFixed(2),
    );

    this.setText(
      'research-density',
      (
        100 * 2 * edgeCount /
        (count * (count - 1))
      ).toFixed(1) + '%',
    );

    this.setText(
      'research-components',
      String(this.countComponents(adjacency)),
    );

    const width = 800;
    const height = 380;

    const svg = d3.select(container)
      .append('svg')
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('preserveAspectRatio', 'xMidYMid meet');

    const linkElements = svg.append('g')
      .selectAll('line')
      .data(links)
      .join('line')
      .attr('stroke', '#64748b')
      .attr('stroke-opacity', 0.3)
      .attr('stroke-width', 1);

    const nodeElements = svg.append('g')
      .selectAll<SVGCircleElement, ResearchNode>('circle')
      .data(nodes)
      .join('circle')
      .attr('r', node =>
        Math.min(12, 5 + adjacency[node.id].length * 0.35),
      )
      .attr('fill', node => COLORS[node.group])
      .attr('stroke', '#f8fafc')
      .attr('stroke-opacity', 0.25)
      .style('cursor', 'grab');

    nodeElements.append('title')
      .text(node =>
        `Участник ${node.id + 1} · ` +
        `Группа ${node.group + 1} · ` +
        `Связей: ${adjacency[node.id].length}`,
      );

    const centerX = (node: ResearchNode) => {
      if (groupCount === 1) return width / 2;

      const angle =
        node.group * Math.PI * 2 / groupCount;

      return width / 2 + Math.cos(angle) * 180;
    };

    const centerY = (node: ResearchNode) => {
      if (groupCount === 1) return height / 2;

      const angle =
        node.group * Math.PI * 2 / groupCount;

      return height / 2 + Math.sin(angle) * 95;
    };

    const simulation =
      d3.forceSimulation<ResearchNode>(nodes)
        .force(
          'link',
          d3.forceLink<ResearchNode, ResearchLink>(links)
            .id(node => node.id)
            .distance(65)
            .strength(0.15),
        )
        .force(
          'charge',
          d3.forceManyBody().strength(-65),
        )
        .force(
          'collision',
          d3.forceCollide(15),
        )
        .force(
          'x',
          d3.forceX<ResearchNode>(centerX).strength(0.15),
        )
        .force(
          'y',
          d3.forceY<ResearchNode>(centerY).strength(0.15),
        )
        .stop();

    this.simulation = simulation;

    const render = () => {
      nodes.forEach(node => {
        node.x = Math.max(
          16,
          Math.min(width - 16, node.x ?? width / 2),
        );

        node.y = Math.max(
          16,
          Math.min(height - 16, node.y ?? height / 2),
        );
      });

      linkElements
        .attr('x1', link =>
          (link.source as ResearchNode).x ?? 0,
        )
        .attr('y1', link =>
          (link.source as ResearchNode).y ?? 0,
        )
        .attr('x2', link =>
          (link.target as ResearchNode).x ?? 0,
        )
        .attr('y2', link =>
          (link.target as ResearchNode).y ?? 0,
        );

      nodeElements
        .attr('cx', node => node.x ?? 0)
        .attr('cy', node => node.y ?? 0);
    };

    simulation.tick(180);

    render();

    simulation.on('tick', render);

    nodeElements.call(
      d3.drag<SVGCircleElement, ResearchNode>()
        .on('start', (event, node) => {
          if (!event.active) {
            simulation.alphaTarget(0.2).restart();
          }

          node.fx = node.x;
          node.fy = node.y;
        })
        .on('drag', (event, node) => {
          node.fx = event.x;
          node.fy = event.y;
        })
        .on('end', (event, node) => {
          if (!event.active) {
            simulation.alphaTarget(0);
          }

          node.fx = null;
          node.fy = null;
        }),
    );
  }

  private countComponents(
    adjacency: number[][],
  ): number {

    const visited = new Set<number>();

    let components = 0;

    for (let i = 0; i < adjacency.length; i++) {
      if (visited.has(i)) continue;

      components++;

      const queue = [i];

      visited.add(i);

      while (queue.length > 0) {
        const current = queue.pop()!;

        for (const neighbor of adjacency[current]) {
          if (visited.has(neighbor)) continue;

          visited.add(neighbor);
          queue.push(neighbor);
        }
      }
    }

    return components;
  }

  private setText(id: string, value: string): void {
    const element = document.getElementById(id);

    if (element) {
      element.textContent = value;
    }
  }

  destroy(): void {
    this.controller?.abort();

    this.controller = null;

    this.simulation?.stop();

    this.simulation = null;

    document.getElementById('research-network')
      ?.replaceChildren();
  }
}
