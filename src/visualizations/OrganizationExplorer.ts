
import * as d3 from 'd3';
import { gsap } from 'gsap';

type Edge = [string, string];

interface Node {
  id: string;
  label: string;
  x: number;
  y: number;
  color?: string;
}

interface Model {
  name: string;
  description: string;
  advantage: string;
  limitation: string;
  nodes: Node[];
  edges: Edge[];
}

export class OrganizationExplorer {

  private controller: AbortController | null = null;

  private timeline: gsap.core.Timeline | null = null;

  private model: Model | null = null;

  private edges: Edge[] = [];

  private source = '';

  private target = '';

  private readonly reducedMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  );

  initialize(): void {

    this.destroy();

    this.controller = new AbortController();

    const signal = this.controller.signal;

    const bind = (id: string, callback: () => void) => {

      document.getElementById(id)
        ?.addEventListener('click', callback, { signal });
    };

    document.getElementById('org-explorer-source')
      ?.addEventListener('change', event => {

        this.source =
          (event.target as HTMLSelectElement).value;

        this.render();

      }, { signal });

    document.getElementById('org-explorer-target')
      ?.addEventListener('change', event => {

        this.target =
          (event.target as HTMLSelectElement).value;

        this.render();

      }, { signal });

    bind('org-explorer-send', () => this.send());

    bind('org-explorer-add', () => {

      if (this.source === this.target) return;

      if (this.hasEdge(this.source, this.target)) return;

      this.edges.push([this.source, this.target]);

      this.render();
    });

    bind('org-explorer-remove', () => {

      this.edges = this.edges.filter(edge =>

        this.edgeKey(...edge) !==
        this.edgeKey(this.source, this.target),
      );

      this.render();
    });

    bind('org-explorer-reset', () => {

      if (this.model) this.load(this.model);
    });
  }

  load(model: Model): void {

    this.model = model;

    this.edges = model.edges.map(
      edge => [...edge] as Edge,
    );

    this.source = model.nodes[0].id;

    this.target = model.nodes[model.nodes.length - 1].id;

    this.populateSelectors();

    this.render(true);
  }

  private edgeKey(a: string, b: string): string {

    return [a, b].sort().join(':');
  }

  private hasEdge(a: string, b: string): boolean {

    return this.edges.some(edge =>

      this.edgeKey(...edge) === this.edgeKey(a, b),
    );
  }

  private neighbors(id: string): string[] {

    return this.edges.flatMap(([a, b]) => {

      if (a === id) return [b];

      if (b === id) return [a];

      return [];
    });
  }

  // ======================================================
  // SHORTEST COMMUNICATION PATH
  // ======================================================

  private shortestPath(
    source: string,
    target: string,
  ): string[] {

    const queue: string[][] = [[source]];

    const visited = new Set<string>([source]);

    for (let i = 0; i < queue.length; i++) {

      const path = queue[i];

      const current = path[path.length - 1];

      if (current === target) return path;

      for (const neighbor of this.neighbors(current)) {

        if (visited.has(neighbor)) continue;

        visited.add(neighbor);

        queue.push([...path, neighbor]);
      }
    }

    return [];
  }

  // ======================================================
  // GRAPH ANALYTICS
  // ======================================================

  private calculateMetrics() {

    const nodes = this.model?.nodes ?? [];

    const n = nodes.length;

    const m = this.edges.length;

    const degrees = nodes.map(
      node => this.neighbors(node.id).length,
    );

    const maxDegree = Math.max(0, ...degrees);

    const density = n > 1

      ? 2 * m / (n * (n - 1))

      : 0;

    const centralization = n > 2

      ? degrees.reduce(
          (sum, degree) => sum + maxDegree - degree,
          0,
        ) / ((n - 1) * (n - 2))

      : 0;

    let totalDistance = 0;

    let reachablePairs = 0;

    let diameter = 0;

    for (let i = 0; i < n; i++) {

      for (let j = i + 1; j < n; j++) {

        const path = this.shortestPath(
          nodes[i].id,
          nodes[j].id,
        );

        if (!path.length) continue;

        const distance = path.length - 1;

        totalDistance += distance;

        reachablePairs++;

        diameter = Math.max(diameter, distance);
      }
    }

    const visited = new Set<string>();

    let components = 0;

    for (const node of nodes) {

      if (visited.has(node.id)) continue;

      components++;

      const queue = [node.id];

      visited.add(node.id);

      for (let i = 0; i < queue.length; i++) {

        for (const neighbor of this.neighbors(queue[i])) {

          if (visited.has(neighbor)) continue;

          visited.add(neighbor);

          queue.push(neighbor);
        }
      }
    }

    return {

      nodes: n,

      edges: m,

      density,

      centralization,

      components,

      diameter: components === 1 ? diameter : null,

      averageDistance: reachablePairs

        ? totalDistance / reachablePairs

        : null,
    };
  }

  // ======================================================
  // SELECTORS
  // ======================================================

  private populateSelectors(): void {

    if (!this.model) return;

    const selectors = [

      ['org-explorer-source', this.source],

      ['org-explorer-target', this.target],
    ];

    for (const [id, selected] of selectors) {

      const select = document.getElementById(id) as HTMLSelectElement | null;

      if (!select) continue;

      select.replaceChildren();

      for (const node of this.model.nodes) {

        const option = document.createElement('option');

        option.value = node.id;

        option.textContent = node.label;

        select.append(option);
      }

      select.value = selected;
    }
  }

  private syncSelectors(): void {

    const source = document.getElementById(
      'org-explorer-source',
    ) as HTMLSelectElement | null;

    const target = document.getElementById(
      'org-explorer-target',
    ) as HTMLSelectElement | null;

    if (source) source.value = this.source;

    if (target) target.value = this.target;
  }

  // ======================================================
  // D3 ORGANIZATION GRAPH
  // ======================================================

  private render(animate = false): void {

    this.timeline?.kill();

    this.timeline = null;

    const container = document.getElementById(
      'org-explorer-graph',
    );

    if (!container || !this.model) return;

    container.replaceChildren();

    const nodes = this.model.nodes;

    const map = new Map(
      nodes.map(node => [node.id, node]),
    );

    const route = this.shortestPath(
      this.source,
      this.target,
    );

    const routeEdges = new Set<string>();

    for (let i = 1; i < route.length; i++) {

      routeEdges.add(
        this.edgeKey(route[i - 1], route[i]),
      );
    }

    const svg = d3.select(container)

      .append('svg')

      .attr('viewBox', '-15 0 750 400')

      .attr('role', 'group')

      .attr('aria-label', 'Организационная структура');

    const links = svg.append('g')

      .selectAll('line')

      .data(this.edges)

      .join('line')

      .attr('x1', edge => map.get(edge[0])!.x)

      .attr('y1', edge => map.get(edge[0])!.y)

      .attr('x2', edge => map.get(edge[1])!.x)

      .attr('y2', edge => map.get(edge[1])!.y)

      .attr('stroke', edge =>

        routeEdges.has(this.edgeKey(...edge))

          ? '#fbbf24'

          : '#2dd4bf',
      )

      .attr('stroke-width', edge =>

        routeEdges.has(this.edgeKey(...edge))

          ? 3 : 1.5,
      )

      .attr('stroke-opacity', edge =>

        routeEdges.has(this.edgeKey(...edge))

          ? 0.95 : 0.28,
      );

    const vertices = svg.append('g')

      .selectAll('g.org-explorer-node')

      .data(nodes)

      .join('g')

      .attr('class', 'org-explorer-node')

      .attr('transform', node =>

        `translate(${node.x},${node.y})`,
      )

      .attr('tabindex', 0)

      .attr('role', 'button')

      .attr('aria-label', node =>

        `Выбрать получателя: ${node.label}`,
      );

    const color = (node: Node): string => {

      if (node.id === this.source) return '#38bdf8';

      if (node.id === this.target) return '#fbbf24';

      if (route.includes(node.id)) return '#fbbf24';

      return node.color ?? '#2dd4bf';
    };

    vertices.append('rect')

      .attr('class', 'org-explorer-halo')

      .attr('x', -77)

      .attr('y', -29)

      .attr('width', 154)

      .attr('height', 58)

      .attr('rx', 14)

      .attr('fill', color)

      .attr('fill-opacity', 0.045);

    vertices.append('rect')

      .attr('class', 'org-explorer-core')

      .attr('x', -70)

      .attr('y', -22)

      .attr('width', 140)

      .attr('height', 44)

      .attr('rx', 10)

      .attr('fill', '#0d1b24')

      .attr('stroke', color)

      .attr('stroke-width', node =>

        route.includes(node.id) ? 2 : 1,
      );

    vertices.append('text')

      .attr('text-anchor', 'middle')

      .attr('dy', '0.35em')

      .attr('font-size', 14)

      .attr('font-weight', 600)

      .attr('fill', '#f8fafc')

      .attr('pointer-events', 'none')

      .text(node => node.label);

    vertices.append('text')

      .attr('text-anchor', 'middle')

      .attr('y', -33)

      .attr('font-size', 10)

      .attr('fill', color)

      .text(node => {

        if (node.id === this.source) return 'SOURCE';

        if (node.id === this.target) return 'TARGET';

        return '';
      });

    const choose = (node: Node) => {

      this.target = node.id;

      this.syncSelectors();

      this.render();
    };

    vertices

      .on('click', (_, node) => choose(node))

      .on('keydown', (event: KeyboardEvent, node) => {

        if (event.key === 'Enter' || event.key === ' ') {

          event.preventDefault();

          event.stopPropagation();

          choose(node);

          container.querySelectorAll<SVGGElement>(
            '.org-explorer-node',
          )[nodes.indexOf(node)]?.focus();
        }
      });

    svg.append('g')

      .attr('class', 'org-explorer-pulses')

      .attr('pointer-events', 'none');

    if (animate && !this.reducedMotion.matches) {

      this.timeline = gsap.timeline();

      this.timeline.fromTo(

        links.nodes(),

        { opacity: 0 },

        {
          opacity: 1,
          duration: 0.45,
          stagger: 0.025,
        },

        0,
      );

      this.timeline.fromTo(

        vertices.nodes(),

        { opacity: 0 },

        {
          opacity: 1,
          duration: 0.5,
          stagger: 0.045,
          ease: 'power3.out',
        },

        0.08,
      );
    }

    this.updateInterface(route);
  }

  // ======================================================
  // COMMUNICATION SIMULATOR
  // ======================================================

  private send(): void {

    if (!this.model) return;

    const route = this.shortestPath(
      this.source,
      this.target,
    );

    if (route.length < 2) return;

    this.render();

    this.setText('org-explorer-status', 'TRANSMITTING');

    if (this.reducedMotion.matches) {

      this.setText('org-explorer-status', 'DELIVERED');

      return;
    }

    const map = new Map(
      this.model.nodes.map(node => [node.id, node]),
    );

    const start = map.get(route[0])!;

    const pulse = d3.select(
      '#org-explorer-graph .org-explorer-pulses',
    )

      .append('circle')

      .attr('cx', start.x)

      .attr('cy', start.y)

      .attr('r', 6)

      .attr('fill', '#fef3c7')

      .attr('class', 'org-message-pulse');

    const element = pulse.node();

    if (!element) return;

    this.timeline = gsap.timeline({

      onComplete: () => {

        pulse.remove();

        this.setText(
          'org-explorer-status',
          'DELIVERED',
        );
      },
    });

    for (let i = 1; i < route.length; i++) {

      const next = map.get(route[i])!;

      this.timeline.to(element, {

        attr: {
          cx: next.x,
          cy: next.y,
        },

        duration: 0.42,

        ease: 'power2.inOut',
      });
    }
  }

  // ======================================================
  // INTERFACE
  // ======================================================

  private setText(id: string, value: string): void {

    const element = document.getElementById(id);

    if (element) element.textContent = value;
  }

  private setDisabled(id: string, disabled: boolean): void {

    const button = document.getElementById(id) as HTMLButtonElement | null;

    if (button) button.disabled = disabled;
  }

  private updateInterface(route: string[]): void {

    if (!this.model) return;

    const metrics = this.calculateMetrics();

    const map = new Map(

      this.model.nodes.map(node => [node.id, node.label]),
    );

    this.setText(
      'org-explorer-nodes',
      String(metrics.nodes),
    );

    this.setText(
      'org-explorer-edges',
      String(metrics.edges),
    );

    this.setText(
      'org-explorer-density',
      `${(metrics.density * 100).toFixed(1)}%`,
    );

    this.setText(
      'org-explorer-centralization',
      `${(metrics.centralization * 100).toFixed(1)}%`,
    );

    this.setText(
      'org-explorer-components',
      String(metrics.components),
    );

    this.setText(
      'org-explorer-average',
      metrics.averageDistance?.toFixed(2) ?? '—',
    );

    this.setText(
      'org-explorer-diameter',
      String(metrics.diameter ?? '—'),
    );

    this.setText(
      'org-explorer-hops',
      route.length ? String(route.length - 1) : '—',
    );

    this.setText(
      'org-explorer-route',
      route.length

        ? route.map(id => map.get(id)).join(' → ')

        : 'Маршрут отсутствует',
    );

    this.setText(
      'org-explorer-status',
      route.length ? 'READY' : 'DISCONNECTED',
    );

    this.setText(
      'org-explorer-description',
      this.model.description,
    );

    this.setText(
      'org-explorer-advantage',
      this.model.advantage,
    );

    this.setText(
      'org-explorer-limitation',
      this.model.limitation,
    );

    const same = this.source === this.target;

    const direct = this.hasEdge(
      this.source,
      this.target,
    );

    this.setDisabled(
      'org-explorer-add',
      same || direct,
    );

    this.setDisabled(
      'org-explorer-remove',
      same || !direct,
    );

    this.setDisabled(
      'org-explorer-send',
      route.length < 2,
    );

    let insight: string;

    if (metrics.components > 1) {

      insight =
        `Сеть разделена на ${metrics.components} ` +
        'компонента(ов). Не все подразделения ' +
        'могут обмениваться информацией.';

    } else if (same) {

      insight =
        'Выберите разные подразделения ' +
        'для моделирования коммуникации.';

    } else {

      insight =
        `Кратчайший маршрут содержит ${route.length - 1} ` +
        'перехода(ов). Измените связи и сравните результат.';
    }

    this.setText('org-explorer-insight', insight);
  }

  destroy(): void {

    this.controller?.abort();

    this.controller = null;

    this.timeline?.kill();

    this.timeline = null;

    document.getElementById('org-explorer-graph')
      ?.replaceChildren();

    this.model = null;

    this.edges = [];
  }
}
