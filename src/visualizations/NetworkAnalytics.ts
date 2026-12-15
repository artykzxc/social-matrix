
import * as d3 from 'd3';
import type { Analytics3D } from '../graphics/three/Analytics3D';
import { watchInteractiveScene, interactiveSceneActive } from './InteractiveSceneLifecycle';

type Metric = 'degree' | 'betweenness' | 'closeness';

interface NetworkNode {
  id: string;
  x: number;
  y: number;
}

interface NetworkEdge {
  source: string;
  target: string;
}

interface NodeMetrics {
  degree: number;
  betweenness: number;
  closeness: number;
}

const NODES: NetworkNode[] = [
  { id: 'A', x: 320, y: 190 },
  { id: 'B', x: 145, y: 90 },
  { id: 'C', x: 320, y: 55 },
  { id: 'D', x: 495, y: 90 },
  { id: 'E', x: 510, y: 300 },
  { id: 'F', x: 320, y: 335 },
  { id: 'G', x: 130, y: 300 },
  { id: 'H', x: 65, y: 190 },
];

const DEFAULT_EDGES = [
  'AB', 'AC', 'AD', 'AE', 'AF',
  'BC', 'BH', 'DE', 'EF', 'FG', 'GH',
];

const METRIC_NAMES: Record<Metric, string> = {
  degree: 'Степенная центральность',
  betweenness: 'Центральность посредничества',
  closeness: 'Центральность близости',
};

const METRIC_DESCRIPTIONS: Record<Metric, string> = {
  degree:
    'Показывает долю участников, с которыми узел связан напрямую.',

  betweenness:
    'Показывает, насколько часто узел находится на кратчайших путях между другими участниками.',

  closeness:
    'Характеризует близость узла к остальной сети с учётом достижимости.',
};

export class NetworkAnalytics {

  private visual3D: Analytics3D | null = null;
  private sceneClass: typeof Analytics3D | null = null;
  private sceneLoading = false;
  private sceneFailed = false;

  private ensureScene(host: HTMLElement): boolean {
    if (!interactiveSceneActive(host) || !this.controller) return false;
    if (this.sceneClass) return true;
    if (this.sceneLoading || this.sceneFailed) return false;
    this.sceneLoading = true;
    const controller = this.controller;
    void import('../graphics/three/Analytics3D').then(module => {
      this.sceneClass = module.Analytics3D;
    }).catch(error => {
      this.sceneFailed = true;
      console.warn('[Analytics3D] SVG fallback', error);
    }).finally(() => {
      this.sceneLoading = false;
      if (this.controller === controller && !controller.signal.aborted && interactiveSceneActive(host)) this.renderGraph();
      else if (this.controller && !this.controller.signal.aborted) {
        const current = document.getElementById('analytics-graph');
        if (current && interactiveSceneActive(current)) this.renderGraph();
      }
    });
    return false;
  }


  private controller: AbortController | null = null;

  private edges: NetworkEdge[] = [];

  private metrics = new Map<string, NodeMetrics>();

  private metric: Metric = 'degree';

  private selected = 'A';

  private target: string | null = null;

  private mode: 'inspect' | 'path' | 'edit' = 'inspect';

  private pending: string | null = null;

  // ======================================================
  // INITIALIZATION
  // ======================================================

  initialize(): void {

    this.destroy();

    if (!document.getElementById('analytics-graph')) {
      return;
    }

    this.controller = new AbortController();

    const signal = this.controller.signal;
    const sceneHost = document.getElementById('analytics-graph')!;
    watchInteractiveScene(sceneHost, signal, () => {
      if (!interactiveSceneActive(sceneHost)) {
        this.visual3D?.destroy();
        this.visual3D = null;
      } else if (!this.visual3D && !this.sceneFailed) {
        this.renderGraph();
      }
    });

    document.querySelectorAll<HTMLButtonElement>(
      '[data-analytics-metric]',
    ).forEach(button => {

      button.addEventListener('click', () => {

        const metric = button.dataset.analyticsMetric;

        if (
          metric === 'degree' ||
          metric === 'betweenness' ||
          metric === 'closeness'
        ) {

          this.metric = metric;

          this.refresh();
        }

      }, { signal });
    });

    document.querySelectorAll<HTMLButtonElement>(
      '[data-analytics-mode]',
    ).forEach(button => {

      button.addEventListener('click', () => {

        const mode = button.dataset.analyticsMode;

        if (
          mode === 'inspect' ||
          mode === 'path' ||
          mode === 'edit'
        ) {

          this.mode = mode;

          this.pending = null;

          this.target = null;

          this.refresh();
        }

      }, { signal });
    });

    document.getElementById('analytics-reset')
      ?.addEventListener('click', () => {

        this.reset();

      }, { signal });

    this.reset();
  }

  private reset(): void {

    this.edges = DEFAULT_EDGES.map(edge => ({
      source: edge[0],
      target: edge[1],
    }));

    this.metric = 'degree';

    this.mode = 'inspect';

    this.selected = 'A';

    this.target = null;

    this.pending = null;

    this.calculateMetrics();

    this.refresh();
  }

  // ======================================================
  // GRAPH STRUCTURE
  // ======================================================

  private adjacency(): Map<string, string[]> {

    const graph = new Map<string, string[]>();

    NODES.forEach(node => {
      graph.set(node.id, []);
    });

    this.edges.forEach(edge => {

      graph.get(edge.source)?.push(edge.target);

      graph.get(edge.target)?.push(edge.source);
    });

    return graph;
  }

  private distances(
    source: string,
    graph = this.adjacency(),
  ): Map<string, number> {

    const distances = new Map<string, number>([
      [source, 0],
    ]);

    const queue = [source];

    for (let i = 0; i < queue.length; i++) {

      const current = queue[i];

      const distance = distances.get(current)!;

      for (const neighbor of graph.get(current) ?? []) {

        if (distances.has(neighbor)) continue;

        distances.set(neighbor, distance + 1);

        queue.push(neighbor);
      }
    }

    return distances;
  }

  // ======================================================
  // SHORTEST PATH — BFS
  // ======================================================

  private shortestPath(
    source: string,
    target: string,
  ): string[] {

    const graph = this.adjacency();

    const previous = new Map<string, string | null>([
      [source, null],
    ]);

    const queue = [source];

    for (let i = 0; i < queue.length; i++) {

      const current = queue[i];

      if (current === target) break;

      for (const neighbor of graph.get(current) ?? []) {

        if (previous.has(neighbor)) continue;

        previous.set(neighbor, current);

        queue.push(neighbor);
      }
    }

    if (!previous.has(target)) return [];

    const path: string[] = [];

    let current: string | null = target;

    while (current !== null) {

      path.push(current);

      current = previous.get(current) ?? null;
    }

    return path.reverse();
  }

  // ======================================================
  // CENTRALITY ANALYTICS
  // ======================================================

  private calculateMetrics(): void {

    const graph = this.adjacency();

    const n = NODES.length;

    const betweenness = new Map<string, number>();

    this.metrics.clear();

    NODES.forEach(node => {

      betweenness.set(node.id, 0);

      const distances = this.distances(node.id, graph);

      const reachable = distances.size - 1;

      const totalDistance = Array.from(
        distances.values(),
      ).reduce((sum, distance) => sum + distance, 0);

      const degree =
        (graph.get(node.id)?.length ?? 0) / (n - 1);

      // Reachability-adjusted closeness.

      const closeness = totalDistance > 0

        ? (reachable / totalDistance) *
          (reachable / (n - 1))

        : 0;

      this.metrics.set(node.id, {

        degree,

        closeness,

        betweenness: 0,
      });
    });

    // Brandes algorithm for unweighted graphs.

    for (const source of NODES) {

      const stack: string[] = [];

      const predecessors = new Map<string, string[]>();

      const sigma = new Map<string, number>();

      const distance = new Map<string, number>();

      const dependency = new Map<string, number>();

      NODES.forEach(node => {

        predecessors.set(node.id, []);

        sigma.set(node.id, 0);

        distance.set(node.id, -1);

        dependency.set(node.id, 0);
      });

      sigma.set(source.id, 1);

      distance.set(source.id, 0);

      const queue = [source.id];

      for (let i = 0; i < queue.length; i++) {

        const v = queue[i];

        stack.push(v);

        for (const w of graph.get(v) ?? []) {

          if (distance.get(w) === -1) {

            distance.set(w, distance.get(v)! + 1);

            queue.push(w);
          }

          if (
            distance.get(w) === distance.get(v)! + 1
          ) {

            sigma.set(
              w,
              sigma.get(w)! + sigma.get(v)!,
            );

            predecessors.get(w)!.push(v);
          }
        }
      }

      while (stack.length) {

        const w = stack.pop()!;

        for (const v of predecessors.get(w) ?? []) {

          const contribution =

            sigma.get(v)! / sigma.get(w)! *

            (1 + dependency.get(w)!);

          dependency.set(

            v,

            dependency.get(v)! + contribution,
          );
        }

        if (w !== source.id) {

          betweenness.set(

            w,

            betweenness.get(w)! + dependency.get(w)!,
          );
        }
      }
    }

    const normalization = (n - 1) * (n - 2);

    NODES.forEach(node => {

      const metrics = this.metrics.get(node.id)!;

      metrics.betweenness = normalization > 0

        ? betweenness.get(node.id)! / normalization

        : 0;
    });
  }

  private score(id: string): number {

    return this.metrics.get(id)?.[this.metric] ?? 0;
  }

  // ======================================================
  // INTERACTION
  // ======================================================

  private selectNode(id: string): void {

    if (this.mode === 'inspect') {

      this.selected = id;

      this.target = null;

    } else if (this.mode === 'path') {

      if (this.pending === null) {

        this.selected = id;

        this.pending = id;

        this.target = null;

      } else {

        this.target = id;

        this.pending = null;
      }

    } else {

      if (this.pending === null) {

        this.pending = id;

        this.selected = id;

      } else {

        if (this.pending !== id) {

          this.toggleEdge(this.pending, id);
        }

        this.pending = null;
      }
    }

    this.refresh();
  }

  private toggleEdge(a: string, b: string): void {

    if (a === b) return;

    const index = this.edges.findIndex(edge =>

      (edge.source === a && edge.target === b) ||

      (edge.source === b && edge.target === a),
    );

    if (index >= 0) {

      this.edges.splice(index, 1);

    } else {

      this.edges.push({
        source: a,
        target: b,
      });
    }

    this.calculateMetrics();
  }

  // ======================================================
  // GRAPH RENDERING
  // ======================================================

  private renderGraph(): void {

    const container = document.getElementById(
      'analytics-graph',
    );

    if (!container) return;

    container.replaceChildren();

    const graph = this.adjacency();

    const neighbors = new Set(
      graph.get(this.selected) ?? [],
    );

    const path = this.target !== null

      ? this.shortestPath(this.selected, this.target)

      : [];

    const pathNodes = new Set(path);

    const pathEdges = new Set<string>();

    for (let i = 1; i < path.length; i++) {

      pathEdges.add(
        [path[i - 1], path[i]].sort().join(''),
      );
    }

    const positions = new Map(
      NODES.map(node => [node.id, node]),
    );

    const color = d3.scaleLinear<string>()

      .domain([0, 0.5, 1])

      .range([
        '#475569',
        '#8b5cf6',
        '#e9d5ff',
      ])

      .clamp(true);

    const svg = d3.select(container)

      .append('svg')

      .attr('viewBox', '0 0 600 390')

      .attr('role', 'group')

      .attr(
        'aria-label',
        'Интерактивный граф центральности',
      );

    // Background rings.

    const rings = svg.append('g');

    [65, 115, 165].forEach(radius => {

      rings.append('circle')

        .attr('cx', 320)

        .attr('cy', 190)

        .attr('r', radius)

        .attr('fill', 'none')

        .attr('stroke', '#8b5cf6')

        .attr('stroke-opacity', 0.07)

        .attr('stroke-dasharray', '4 8');
    });

    // Network edges.

    svg.append('g')

      .selectAll('line')

      .data(this.edges)

      .join('line')

      .attr('x1', edge =>
        positions.get(edge.source)!.x,
      )

      .attr('y1', edge =>
        positions.get(edge.source)!.y,
      )

      .attr('x2', edge =>
        positions.get(edge.target)!.x,
      )

      .attr('y2', edge =>
        positions.get(edge.target)!.y,
      )

      .attr('stroke', edge => {

        const key = [
          edge.source,
          edge.target,
        ].sort().join('');

        return pathEdges.has(key)

          ? '#fbbf24'

          : '#8b5cf6';
      })

      .attr('stroke-width', edge => {

        const key = [
          edge.source,
          edge.target,
        ].sort().join('');

        return pathEdges.has(key) ? 4 : 1.8;
      })

      .attr('stroke-opacity', edge => {

        const key = [
          edge.source,
          edge.target,
        ].sort().join('');

        if (pathEdges.has(key)) return 1;

        if (path.length) return 0.12;

        if (
          edge.source === this.selected ||
          edge.target === this.selected
        ) return 0.85;

        return 0.25;
      });

    // Network vertices.

    const nodes = svg.append('g')

      .selectAll('g.analytics-node')

      .data(NODES)

      .join('g')

      .attr('class', 'analytics-node')

      .attr('transform', node =>
        `translate(${node.x},${node.y})`,
      )

      .attr('role', 'button')

      .attr('tabindex', 0)

      .attr('aria-label', node =>

        `Участник ${node.id}, ` +

        `${METRIC_NAMES[this.metric]}: ` +

        this.score(node.id).toFixed(3),
      )

      .attr('aria-pressed', node =>
        String(node.id === this.selected),
      )

      .style('cursor', 'pointer');

    nodes.append('circle')

      .attr('r', node =>
        25 + this.score(node.id) * 24,
      )

      .attr('fill', node =>
        color(this.score(node.id)),
      )

      .attr('fill-opacity', 0.065);

    nodes.append('circle')

      .attr('class', 'analytics-node-core')

      .attr('r', node =>
        15 + this.score(node.id) * 19,
      )

      .attr('fill', node =>
        color(this.score(node.id)),
      )

      .attr('stroke', node => {

        if (pathNodes.has(node.id)) {
          return '#fbbf24';
        }

        if (node.id === this.selected) {
          return '#ffffff';
        }

        if (neighbors.has(node.id)) {
          return '#c4b5fd';
        }

        return '#64748b';
      })

      .attr('stroke-width', node =>

        node.id === this.selected ||
        pathNodes.has(node.id)

          ? 3 : 1.2,
      );

    nodes.append('text')

      .attr('text-anchor', 'middle')

      .attr('dy', '0.35em')

      .attr('font-size', 17)

      .attr('font-weight', 800)

      .attr('fill', '#ffffff')

      .attr('stroke', '#111827')

      .attr('stroke-width', 2)

      .attr('paint-order', 'stroke')

      .attr('pointer-events', 'none')

      .text(node => node.id);

    nodes.append('text')

      .attr('y', node =>
        29 + this.score(node.id) * 19,
      )

      .attr('text-anchor', 'middle')

      .attr('font-size', 11)

      .attr('fill', '#cbd5e1')

      .attr('pointer-events', 'none')

      .text(node =>
        this.score(node.id).toFixed(3),
      );

    nodes.append('title')

      .text(node =>

        `Участник ${node.id}\n` +

        `Центральность: ${this.score(node.id).toFixed(3)}`,
      );

    nodes

      .on('click', (_, node) => {

        this.selectNode(node.id);
      })

      .on('keydown', (event: KeyboardEvent, node) => {

        if (
          event.key === 'Enter' ||
          event.key === ' '
        ) {

          event.preventDefault();

          event.stopPropagation();

          this.selectNode(node.id);

          container.querySelectorAll<SVGGElement>(
            '.analytics-node',
          )[NODES.indexOf(node)]?.focus();
        }
      });
    if (!interactiveSceneActive(container)) {
      this.visual3D?.destroy();
      this.visual3D = null;
      return;
    }
    if (!this.ensureScene(container) || !this.sceneClass) return;
    try {
      this.visual3D ??= new this.sceneClass(container, id => this.selectNode(id));
      this.visual3D.update(NODES.map(n => ({...n, score: this.score(n.id)})), this.edges, this.selected, path, neighbors);
    } catch (error) {
      this.visual3D?.destroy();
      this.visual3D = null;
      console.warn('[Analytics3D] SVG fallback', error);
    }
  }

  // ======================================================
  // RANKING
  // ======================================================

  private renderRanking(): void {

    const container = document.getElementById(
      'analytics-ranking',
    );

    if (!container) return;

    container.replaceChildren();

    const ranking = [...NODES].sort(

      (a, b) => this.score(b.id) - this.score(a.id),
    );

    ranking.forEach((node, index) => {

      const row = document.createElement('button');

      row.type = 'button';

      row.className = 'analytics-rank-row';

      row.classList.toggle(
        'is-selected',
        node.id === this.selected,
      );

      const rank = document.createElement('span');

      rank.className = 'analytics-rank-index';

      rank.textContent = String(index + 1);

      const name = document.createElement('strong');

      name.textContent = node.id;

      const track = document.createElement('span');

      track.className = 'analytics-rank-track';

      const bar = document.createElement('span');

      bar.className = 'analytics-rank-bar';

      bar.style.width = `${this.score(node.id) * 100}%`;

      track.appendChild(bar);

      const value = document.createElement('span');

      value.className = 'analytics-rank-value';

      value.textContent =
        this.score(node.id).toFixed(3);

      row.append(rank, name, track, value);

      row.addEventListener('click', () => {

        this.selectNode(node.id);

        container.querySelectorAll<HTMLButtonElement>(
          '.analytics-rank-row',
        )[index]?.focus();
      });

      container.appendChild(row);
    });
  }

  // ======================================================
  // INSPECTOR AND METRICS
  // ======================================================

  private setText(id: string, value: string): void {

    const element = document.getElementById(id);

    if (element) {

      element.textContent = value;
    }
  }

  private updateInspector(): void {

    const metrics = this.metrics.get(this.selected);

    if (!metrics) return;

    const graph = this.adjacency();

    const degree =
      graph.get(this.selected)?.length ?? 0;

    const density =

      2 * this.edges.length /

      (NODES.length * (NODES.length - 1));

    this.setText(
      'analytics-selected',
      `Участник ${this.selected}`,
    );

    this.setText(
      'analytics-degree',
      metrics.degree.toFixed(3),
    );

    this.setText(
      'analytics-betweenness',
      metrics.betweenness.toFixed(3),
    );

    this.setText(
      'analytics-closeness',
      metrics.closeness.toFixed(3),
    );

    this.setText(
      'analytics-connections',
      String(degree),
    );

    this.setText(
      'analytics-edge-count',
      String(this.edges.length),
    );

    this.setText(
      'analytics-density',
      `${(density * 100).toFixed(1)}%`,
    );

    this.setText(
      'analytics-metric-name',
      METRIC_NAMES[this.metric],
    );

    let insight = METRIC_DESCRIPTIONS[this.metric];

    if (this.mode === 'path') {

      if (this.target !== null) {

        const path = this.shortestPath(
          this.selected,
          this.target,
        );

        insight = path.length

          ? `Кратчайший путь: ${path.join(' → ')}. ` +
            `Расстояние: ${path.length - 1}.`

          : 'Между выбранными участниками нет пути.';

      } else {

        insight = this.pending

          ? `Источник: ${this.pending}. Выберите конечный узел.`

          : 'Выберите начальный и конечный узлы.';
      }
    }

    if (this.mode === 'edit') {

      insight = this.pending

        ? `Выбран узел ${this.pending}. Нажмите на второй узел.`

        : 'Выберите два узла, чтобы добавить или удалить связь.';
    }

    this.setText('analytics-insight', insight);
  }

  private updateButtons(): void {

    document.querySelectorAll<HTMLButtonElement>(
      '[data-analytics-metric]',
    ).forEach(button => {

      const active =
        button.dataset.analyticsMetric === this.metric;

      button.classList.toggle('is-active', active);

      button.setAttribute(
        'aria-pressed',
        String(active),
      );
    });

    document.querySelectorAll<HTMLButtonElement>(
      '[data-analytics-mode]',
    ).forEach(button => {

      const active =
        button.dataset.analyticsMode === this.mode;

      button.classList.toggle('is-active', active);

      button.setAttribute(
        'aria-pressed',
        String(active),
      );
    });
  }

  private refresh(): void {

    this.renderGraph();

    this.renderRanking();

    this.updateInspector();

    this.updateButtons();
  }

  destroy(): void {
    this.visual3D?.destroy();
    this.visual3D = null;

    this.controller?.abort();

    this.controller = null;

    this.edges = [];

    this.metrics.clear();

    document.getElementById('analytics-graph')
      ?.replaceChildren();

    document.getElementById('analytics-ranking')
      ?.replaceChildren();
  }
}
