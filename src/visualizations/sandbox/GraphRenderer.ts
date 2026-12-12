
import * as d3 from 'd3';

import {
  COLORS,
  type SandboxNode,
  type SandboxNetwork,
  type SimulationState,
} from './types';

interface RenderLink
  extends d3.SimulationLinkDatum<SandboxNode> {
  source: number | SandboxNode;
  target: number | SandboxNode;
}

export class GraphRenderer {
  private simulation:
    d3.Simulation<SandboxNode, RenderLink> | null = null;

  private readonly width = 800;
  private readonly height = 360;

  mount(
    network: SandboxNetwork,
    onSelect: (id: number) => void,
  ): void {
    this.destroy();

    const container =
      document.getElementById('research-network');

    if (!container) return;

    const nodes = network.nodes;

    const links: RenderLink[] = network.edges.map(
      edge => ({ ...edge }),
    );

    const width = this.width;
    const height = this.height;

    const svg = d3.select(container)
      .append('svg')
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('role', 'group')
      .attr('aria-label', 'Интерактивная социальная сеть');

    const defs = svg.append('defs');

    const glow = defs.append('filter')
      .attr('id', 'sandbox-glow');

    glow.append('feGaussianBlur')
      .attr('stdDeviation', 3)
      .attr('result', 'blur');

    const merge = glow.append('feMerge');

    merge.append('feMergeNode').attr('in', 'blur');
    merge.append('feMergeNode').attr('in', 'SourceGraphic');

    const center = (group: number) => {
      const angle =
        group * Math.PI * 2 / network.config.groups;

      return network.config.groups === 1
        ? [width / 2, height / 2]
        : [
            width / 2 + Math.cos(angle) * 230,
            height / 2 + Math.sin(angle) * 105,
          ];
    };

    const background = svg.append('g');

    for (let group = 0; group < network.config.groups; group++) {
      const [x, y] = center(group);

      background.append('circle')
        .attr('cx', x)
        .attr('cy', y)
        .attr('r', 85)
        .attr('fill', COLORS[group])
        .attr('fill-opacity', 0.025)
        .attr('stroke', COLORS[group])
        .attr('stroke-opacity', 0.12)
        .attr('stroke-dasharray', '5 7');
    }

    const linkElements = svg.append('g')
      .selectAll<SVGLineElement, RenderLink>('line')
      .data(links)
      .join('line')
      .attr('stroke-width', 1.2);

    const nodeElements = svg.append('g')
      .selectAll<SVGCircleElement, SandboxNode>('circle')
      .data(nodes)
      .join('circle')
      .attr('class', 'sandbox-node')
      .attr('r', 7)
      .attr('fill', node => COLORS[node.group])
      .attr('stroke', '#f8fafc')
      .attr('stroke-opacity', 0.3)
      .attr('tabindex', 0)
      .attr('role', 'button')
      .attr('aria-label', node => `Участник ${node.id + 1}`)
      .on('click', (_, node) => onSelect(node.id))
      .on('keydown', (event: KeyboardEvent, node) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          event.stopPropagation();
          onSelect(node.id);
        }
      });

    nodeElements.append('title')
      .text(node =>
        `Участник ${node.id + 1} · Группа ${node.group + 1}`,
      );

    const simulation = d3.forceSimulation<SandboxNode>(nodes)
      .force(
        'link',
        d3.forceLink<SandboxNode, RenderLink>(links)
          .id(node => node.id)
          .distance(55)
          .strength(0.1),
      )
      .force('charge', d3.forceManyBody().strength(-65))
      .force('collision', d3.forceCollide(13))
      .force(
        'x',
        d3.forceX<SandboxNode>(
          node => center(node.group)[0],
        ).strength(0.2),
      )
      .force(
        'y',
        d3.forceY<SandboxNode>(
          node => center(node.group)[1],
        ).strength(0.2),
      )
      .stop();

    this.simulation = simulation;

    linkElements
      .attr('stroke', link =>
        (link.source as SandboxNode).group ===
        (link.target as SandboxNode).group
          ? '#64748b'
          : '#fbbf24',
      )
      .attr('stroke-opacity', 0.24);

    const render = () => {
      nodes.forEach(node => {
        node.x = Math.max(
          15,
          Math.min(width - 15, node.x ?? width / 2),
        );

        node.y = Math.max(
          15,
          Math.min(height - 15, node.y ?? height / 2),
        );
      });

      linkElements
        .attr('x1', link => (link.source as SandboxNode).x ?? 0)
        .attr('y1', link => (link.source as SandboxNode).y ?? 0)
        .attr('x2', link => (link.target as SandboxNode).x ?? 0)
        .attr('y2', link => (link.target as SandboxNode).y ?? 0);

      nodeElements
        .attr('cx', node => node.x ?? 0)
        .attr('cy', node => node.y ?? 0);
    };

    simulation.tick(160);
    render();

    simulation.on('tick', render);

    nodeElements.call(
      d3.drag<SVGCircleElement, SandboxNode>()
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

  update(
    state: SimulationState,
    selected: number | null,
    pending: number | null,
    simulationMode: boolean,
  ): void {
    const reached = new Set(state.reached);

    d3.select('#research-network')
      .selectAll<SVGCircleElement, SandboxNode>(
        '.sandbox-node',
      )
      .attr('r', node =>
        node.id === selected || node.id === pending
          ? 11
          : 7,
      )
      .attr('fill', node => {
        if (node.id === pending) return '#fbbf24';

        if (simulationMode) {
          if (node.id === state.source) return '#fbbf24';

          return reached.has(node.id)
            ? '#2dd4bf'
            : '#334155';
        }

        return COLORS[node.group];
      })
      .attr('stroke', node =>
        node.id === selected ? '#ffffff' : '#cbd5e1',
      )
      .attr('stroke-width', node =>
        node.id === selected ? 2.5 : 1,
      )
      .attr('filter', node =>
        simulationMode && reached.has(node.id)
          ? 'url(#sandbox-glow)'
          : null,
      );

    d3.select('#research-network')
      .selectAll<SVGLineElement, RenderLink>('line')
      .attr('stroke-opacity', link => {
        if (!simulationMode) return 0.24;

        const a = (link.source as SandboxNode).id;
        const b = (link.target as SandboxNode).id;

        return reached.has(a) && reached.has(b)
          ? 0.7
          : 0.12;
      });
  }

  destroy(): void {
    this.simulation?.stop();
    this.simulation = null;

    document.getElementById('research-network')
      ?.replaceChildren();
  }
}
