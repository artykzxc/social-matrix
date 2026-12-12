
import * as d3 from 'd3';

import { GroupLaboratory } from './GroupLaboratory';

import { NetworkAnalytics } from './NetworkAnalytics';

import { InformationDiffusion } from './InformationDiffusion';

interface Node {
  id: string;
  x: number;
  y: number;
  group: number;
}

type Edge = [string, string];

const COLORS = [
  '#38bdf8',
  '#8b5cf6',
  '#2dd4bf',
];

export class NetworkVisualizations {

  private readonly groupLaboratory =
    new GroupLaboratory();

  private readonly networkAnalytics =
    new NetworkAnalytics();

  private readonly informationDiffusion =
    new InformationDiffusion();

  // ======================================================
  // LIFECYCLE
  // ======================================================

  initialize(): void {

    this.groupLaboratory.initialize();

    this.networkAnalytics.initialize();

    this.informationDiffusion.initialize();

    this.mountWeakTies();
  }

  // ======================================================
  // SVG FACTORY
  // ======================================================

  private createSVG(
    container: HTMLElement,
    width = 720,
    height = 440,
  ) {

    container.replaceChildren();

    return d3.select(container)

      .append('svg')

      .attr('viewBox', `0 0 ${width} ${height}`)

      .attr('preserveAspectRatio', 'xMidYMid meet');
  }

  // ======================================================
  // STRONG AND WEAK TIES
  // ======================================================

  private mountWeakTies(): void {

    const container = document.getElementById(
      'weak-ties-graph',
    );

    if (!container) return;

    const svg = this.createSVG(container, 560, 400);

    const nodes: Node[] = [];

    const edges: Edge[] = [];

    for (let group = 0; group < 2; group++) {

      const cx = group === 0 ? 150 : 410;

      const cy = 190;

      for (let i = 0; i < 7; i++) {

        const angle = i * Math.PI * 2 / 7;

        nodes.push({

          id: `${group}-${i}`,

          x: cx + Math.cos(angle) * 85,

          y: cy + Math.sin(angle) * 85,

          group,
        });
      }

      for (let i = 0; i < 7; i++) {

        edges.push([

          `${group}-${i}`,

          `${group}-${(i + 1) % 7}`,
        ]);

        edges.push([

          `${group}-${i}`,

          `${group}-${(i + 2) % 7}`,
        ]);
      }

      svg.append('circle')

        .attr('cx', cx)

        .attr('cy', cy)

        .attr('r', 112)

        .attr('fill', COLORS[group])

        .attr('fill-opacity', 0.045)

        .attr('stroke', COLORS[group])

        .attr('stroke-opacity', 0.15);

      svg.append('text')

        .attr('x', cx)

        .attr('y', 335)

        .attr('text-anchor', 'middle')

        .text(`Социальный круг ${group + 1}`);
    }

    const map = new Map(

      nodes.map(node => [node.id, node]),
    );

    svg.selectAll('line.internal')

      .data(edges)

      .join('line')

      .attr('x1', edge => map.get(edge[0])!.x)

      .attr('y1', edge => map.get(edge[0])!.y)

      .attr('x2', edge => map.get(edge[1])!.x)

      .attr('y2', edge => map.get(edge[1])!.y)

      .attr('stroke', edge =>
        COLORS[map.get(edge[0])!.group],
      )

      .attr('stroke-opacity', 0.45)

      .attr('stroke-width', 2);

    const source = map.get('0-0')!;

    const target = map.get('1-3')!;

    svg.append('line')

      .attr('x1', source.x)

      .attr('y1', source.y)

      .attr('x2', target.x)

      .attr('y2', target.y)

      .attr('stroke', '#fbbf24')

      .attr('stroke-width', 3)

      .attr('stroke-dasharray', '6 5');

    svg.append('text')

      .attr('x', 280)

      .attr('y', 125)

      .attr('text-anchor', 'middle')

      .style('fill', '#fbbf24')

      .text('Слабая связь');

    svg.selectAll('circle.participant')

      .data(nodes)

      .join('circle')

      .attr('class', 'participant')

      .attr('cx', node => node.x)

      .attr('cy', node => node.y)

      .attr('r', 10)

      .attr('fill', node => COLORS[node.group])

      .attr('stroke', '#f8fafc')

      .attr('stroke-opacity', 0.2);
  }

  // ======================================================
  // CLEANUP
  // ======================================================

  destroy(): void {

    this.groupLaboratory.destroy();

    this.networkAnalytics.destroy();

    this.informationDiffusion.destroy();

    const container = document.getElementById(
      'weak-ties-graph',
    );

    if (container) {

      d3.select(container)

        .selectAll('*')

        .interrupt()

        .on('click', null)

        .on('keydown', null);

      container.replaceChildren();
    }
  }
}
