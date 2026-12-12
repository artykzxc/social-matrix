
import * as d3 from 'd3';
import { GroupLaboratory } from './GroupLaboratory';
import { NetworkAnalytics } from './NetworkAnalytics';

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

  private readonly networkAnalytics = new NetworkAnalytics();


  private readonly groupLaboratory = new GroupLaboratory();

  private controller = new AbortController();

  private timer: number | null = null;

  private readonly reducedMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  );

  initialize(): void {

    this.groupLaboratory.initialize();
    this.networkAnalytics.initialize();

    this.mountWeakTies();
    this.mountCentrality();
    this.mountDiffusion();
  }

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

  private mountCentrality(): void {
    const container = document.getElementById(
      'centrality-graph',
    );

    if (!container) return;

    const nodes: Node[] = [
      { id: 'A', x: 360, y: 210, group: 0 },
      { id: 'B', x: 160, y: 100, group: 1 },
      { id: 'C', x: 360, y: 65, group: 1 },
      { id: 'D', x: 560, y: 100, group: 1 },
      { id: 'E', x: 570, y: 310, group: 2 },
      { id: 'F', x: 360, y: 375, group: 2 },
      { id: 'G', x: 150, y: 310, group: 2 },
      { id: 'H', x: 65, y: 210, group: 1 },
    ];

    const edges: Edge[] = [
      ['A', 'B'],
      ['A', 'C'],
      ['A', 'D'],
      ['A', 'E'],
      ['A', 'F'],
      ['B', 'C'],
      ['B', 'H'],
      ['D', 'E'],
      ['E', 'F'],
      ['F', 'G'],
      ['G', 'H'],
    ];

    const map = new Map(
      nodes.map(node => [node.id, node]),
    );

    const svg = this.createSVG(container);

    const links = svg.selectAll('line')
      .data(edges)
      .join('line')
      .attr('x1', edge => map.get(edge[0])!.x)
      .attr('y1', edge => map.get(edge[0])!.y)
      .attr('x2', edge => map.get(edge[1])!.x)
      .attr('y2', edge => map.get(edge[1])!.y);

    const vertices = svg.selectAll('g.graph-node')
      .data(nodes)
      .join('g')
      .attr('class', 'graph-node')
      .attr('transform', node =>
        `translate(${node.x},${node.y})`,
      )
      .attr('tabindex', 0)
      .attr('role', 'button')
      .attr('aria-label', node =>
        `Выбрать участника ${node.id}`,
      );

    vertices.append('circle')
      .attr('r', 26)
      .attr('fill', node => COLORS[node.group])
      .attr('fill-opacity', 0.1);

    vertices.append('circle')
      .attr('class', 'node-core')
      .attr('r', 14)
      .attr('fill', node => COLORS[node.group]);

    vertices.append('text')
      .attr('text-anchor', 'middle')
      .attr('y', 5)
      .style('fill', '#060810')
      .style('font-weight', 'bold')
      .text(node => node.id);

    const selectNode = (id: string) => {
      const connected = new Set<string>([id]);

      const incident = edges.filter(edge =>
        edge.includes(id),
      );

      incident.forEach(edge => {
        connected.add(edge[0]);
        connected.add(edge[1]);
      });

      links
        .attr('stroke', edge =>
          edge.includes(id) ? '#a78bfa' : '#475569',
        )
        .attr('stroke-width', edge =>
          edge.includes(id) ? 3 : 1.5,
        )
        .attr('opacity', edge =>
          edge.includes(id) ? 0.9 : 0.2,
        );

      vertices
        .attr('opacity', node =>
          connected.has(node.id) ? 1 : 0.3,
        )
        .attr('aria-pressed', node =>
          String(node.id === id),
        );

      vertices.select('.node-core')
        .attr('r', node =>
          node.id === id ? 21 : 14,
        );

      const degree = incident.length;

      this.setText(
        'centrality-degree',
        String(degree),
      );

      this.setText(
        'centrality-normalized',
        (degree / (nodes.length - 1)).toFixed(2),
      );

      this.setText(
        'centrality-name',
        `Участник ${id}`,
      );
    };

    vertices
      .on('click', (_, node) => {
        selectNode(node.id);
      })
      .on('keydown', (event: KeyboardEvent, node) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          event.stopPropagation();
          selectNode(node.id);
        }
      });

    selectNode('A');
  }

  private mountDiffusion(): void {
    const container = document.getElementById(
      'diffusion-graph',
    );

    if (!container) return;

    const nodes: Node[] = Array.from(
      { length: 12 },
      (_, i) => {
        const group = Math.floor(i / 4);
        const angle = (i % 4) * Math.PI / 2;
        const centers = [
          [180, 140],
          [540, 140],
          [360, 330],
        ];

        return {
          id: String(i),
          x: centers[group][0] + Math.cos(angle) * 65,
          y: centers[group][1] + Math.sin(angle) * 65,
          group,
        };
      },
    );

    const edges: Edge[] = [];

    for (let g = 0; g < 3; g++) {
      for (let i = 0; i < 4; i++) {
        edges.push([
          String(g * 4 + i),
          String(g * 4 + (i + 1) % 4),
        ]);
      }
    }

    edges.push(['0', '6'], ['5', '11'], ['2', '10']);

    const map = new Map(
      nodes.map(node => [node.id, node]),
    );

    const svg = this.createSVG(container);

    const links = svg.selectAll('line')
      .data(edges)
      .join('line')
      .attr('x1', edge => map.get(edge[0])!.x)
      .attr('y1', edge => map.get(edge[0])!.y)
      .attr('x2', edge => map.get(edge[1])!.x)
      .attr('y2', edge => map.get(edge[1])!.y)
      .attr('stroke-width', 2);

    const vertices = svg.selectAll('circle')
      .data(nodes)
      .join('circle')
      .attr('cx', node => node.x)
      .attr('cy', node => node.y)
      .attr('r', 14);

    let reached = new Set<string>(['0']);

    let round = 0;

    const start = document.querySelector<HTMLButtonElement>(
      '#diffusion-start',
    );

    const reset = document.getElementById(
      'diffusion-reset',
    );

    const render = () => {
      vertices.interrupt();

      const fill = (node: Node) =>
        reached.has(node.id) ? '#2dd4bf' : '#334155';

      if (this.reducedMotion.matches) {
        vertices.attr('fill', fill);
      } else {
        vertices.transition()
          .duration(350)
          .attr('fill', fill);
      }

      links.attr('stroke', edge =>
        edge.every(id => reached.has(id))
          ? '#2dd4bf'
          : '#334155',
      );

      this.setText(
        'diffusion-reached',
        `${reached.size} / ${nodes.length}`,
      );

      this.setText(
        'diffusion-round',
        String(round),
      );
    };

    const step = () => {
      const next = new Set(reached);

      for (const [a, b] of edges) {
        if (reached.has(a)) next.add(b);
        if (reached.has(b)) next.add(a);
      }

      if (next.size === reached.size) {
        this.stopTimer();

        if (start) start.disabled = false;

        return;
      }

      reached = next;
      round++;

      render();

      if (reached.size === nodes.length) {
        this.stopTimer();

        if (start) start.disabled = false;
      }
    };

    const resetModel = () => {
      this.stopTimer();

      reached = new Set(['0']);

      round = 0;

      if (start) start.disabled = false;

      render();
    };

    start?.addEventListener('click', () => {
      resetModel();

      start.disabled = true;

      this.timer = window.setInterval(() => {
        if (
          document.hidden ||
          !container.closest('section.present')
        ) {
          return;
        }

        step();
      }, 650);
    }, {
      signal: this.controller.signal,
    });

    reset?.addEventListener('click', resetModel, {
      signal: this.controller.signal,
    });

    render();
  }

  private setText(id: string, value: string): void {
    const element = document.getElementById(id);

    if (element) {
      element.textContent = value;
    }
  }

  private stopTimer(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);

      this.timer = null;
    }
  }

  destroy(): void {

    this.groupLaboratory.destroy();
    this.networkAnalytics.destroy();

    this.stopTimer();

    this.controller.abort();

    for (const id of [
      'weak-ties-graph',
      'centrality-graph',
      'diffusion-graph',
    ]) {
      const element = document.getElementById(id);

      if (element) {
        d3.select(element).selectAll('*')
          .interrupt()
          .on('click', null)
          .on('keydown', null);

        element.replaceChildren();
      }
    }
  }
}
