
import * as d3 from 'd3';
import gsap from 'gsap';
import type { Diffusion3D } from '../graphics/three/Diffusion3D';
import { watchInteractiveScene, interactiveSceneActive } from './InteractiveSceneLifecycle';

type Topology = 'isolated' | 'balanced' | 'connected';

interface DiffusionNode {
  id: string;
  group: number;
  x: number;
  y: number;
}

interface DiffusionEdge {
  source: string;
  target: string;
  bridge: boolean;
}

interface Transmission {
  source: string;
  target: string;
}

interface HistoryPoint {
  round: number;
  reached: number;
  newCases: number;
}

const TOTAL = 18;
const MAX_ROUNDS = 30;

const COLORS = {
  source: '#fbbf24',
  reached: '#a78bfa',
  fresh: '#2dd4bf',
  waiting: '#334155',
  bridge: '#fbbf24',
};

const CENTERS = [
  [145, 100],
  [475, 100],
  [310, 255],
];

const NODES: DiffusionNode[] = Array.from(
  { length: TOTAL },
  (_, i) => {

    const group = Math.floor(i / 6);
    const angle = (i % 6) * Math.PI / 3;
    const [cx, cy] = CENTERS[group];

    return {
      id: String.fromCharCode(65 + i),
      group,
      x: cx + Math.cos(angle) * 65,
      y: cy + Math.sin(angle) * 65,
    };
  },
);

const POSITIONS = new Map(
  NODES.map(node => [node.id, node]),
);

export class InformationDiffusion {

  private graphics: Diffusion3D | null = null;
  private sceneClass: typeof Diffusion3D | null = null;
  private sceneLoading = false;
  private sceneFailed = false;

  private ensureScene(host: HTMLElement): boolean {
    if (!interactiveSceneActive(host) || !this.controller) return false;
    if (this.sceneClass) return true;
    if (this.sceneLoading || this.sceneFailed) return false;
    this.sceneLoading = true;
    const controller = this.controller;
    void import('../graphics/three/Diffusion3D').then(module => {
      this.sceneClass = module.Diffusion3D;
    }).catch(error => {
      this.sceneFailed = true;
      console.warn('[Diffusion3D] SVG fallback', error);
    }).finally(() => {
      this.sceneLoading = false;
      if (this.controller === controller && !controller.signal.aborted && interactiveSceneActive(host)) this.renderGraph();
      else if (this.controller && !this.controller.signal.aborted) {
        const current = document.getElementById('diffusion-pro-graph');
        if (current && interactiveSceneActive(current)) this.renderGraph();
      }
    });
    return false;
  }


  private controller: AbortController | null = null;

  private timer: number | null = null;

  private running = false;

  private source = 'A';

  private probability = 70;

  private interval = 650;

  private topology: Topology = 'balanced';

  private seed = 2026;

  private randomState = 2026;

  private round = 0;

  private reached = new Set<string>();

  private fresh = new Set<string>();

  private edges: DiffusionEdge[] = [];

  private history: HistoryPoint[] = [];

  private transmissions: Transmission[] = [];

  private animations: gsap.core.Tween[] = [];

  private readonly reducedMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  );

  // ======================================================
  // INITIALIZATION
  // ======================================================

  initialize(): void {

    this.destroy();

    if (!document.getElementById('diffusion-pro-graph')) {
      return;
    }

    this.controller = new AbortController();

    const signal = this.controller.signal;
    const sceneHost = document.getElementById('diffusion-pro-graph')!;
    watchInteractiveScene(sceneHost, signal, () => {
      if (!interactiveSceneActive(sceneHost)) {
        this.graphics?.destroy();
        this.graphics = null;
      } else if (!this.graphics && !this.sceneFailed) {
        this.renderGraph();
      }
    });

    const bind = (
      id: string,
      callback: () => void,
    ) => {

      document.getElementById(id)
        ?.addEventListener('click', callback, { signal });
    };

    bind('diffusion-pro-play', () => {

      if (this.running) {
        this.pause();
      } else {
        this.play();
      }
    });

    bind('diffusion-pro-step', () => {

      this.pause();

      this.step();
    });

    bind('diffusion-pro-reset', () => {

      this.reset();
    });

    bind('diffusion-pro-new-seed', () => {

      this.seed = (this.seed + 1) >>> 0;

      this.reset();
    });

    document.getElementById('diffusion-pro-probability')
      ?.addEventListener('input', event => {

        const input = event.target as HTMLInputElement;

        this.probability = Number(input.value);

        this.reset();

      }, { signal });

    document.getElementById('diffusion-pro-speed')
      ?.addEventListener('input', event => {

        const input = event.target as HTMLInputElement;

        this.interval = Number(input.value);

        if (this.running) {

          this.pause();

          this.play();
        }

        this.updateInterface();

      }, { signal });

    document.getElementById('diffusion-pro-seed')
      ?.addEventListener('change', event => {

        const input = event.target as HTMLInputElement;

        const value = Number(input.value);

        this.seed = Number.isFinite(value)
          ? Math.max(0, Math.min(4294967295, Math.floor(value)))
          : 2026;

        this.reset();

      }, { signal });

    document.querySelectorAll<HTMLButtonElement>(
      '[data-diffusion-topology]',
    ).forEach(button => {

      button.addEventListener('click', () => {

        const topology = button.dataset.diffusionTopology;

        if (
          topology === 'isolated' ||
          topology === 'balanced' ||
          topology === 'connected'
        ) {

          this.topology = topology;

          this.reset();
        }

      }, { signal });
    });

    document.addEventListener('visibilitychange', () => {

      if (document.hidden) {

        this.pause();
      }

    }, { signal });

    this.reset();
  }

  // ======================================================
  // REPRODUCIBLE RANDOM GENERATOR
  // ======================================================

  private random(): number {

    // Mulberry32.

    this.randomState =
      (this.randomState + 0x6D2B79F5) >>> 0;

    let t = this.randomState;

    t = Math.imul(t ^ (t >>> 15), t | 1);

    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);

    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // ======================================================
  // NETWORK TOPOLOGY
  // ======================================================

  private createEdges(): DiffusionEdge[] {

    const edges: DiffusionEdge[] = [];

    const keys = new Set<string>();

    const add = (
      a: number,
      b: number,
      bridge = false,
    ) => {

      const source = NODES[a].id;
      const target = NODES[b].id;

      const key = [source, target].sort().join('');

      if (source === target || keys.has(key)) return;

      keys.add(key);

      edges.push({
        source,
        target,
        bridge,
      });
    };

    for (let group = 0; group < 3; group++) {

      const offset = group * 6;

      for (let i = 0; i < 6; i++) {

        add(offset + i, offset + (i + 1) % 6);

        add(offset + i, offset + (i + 2) % 6);
      }
    }

    if (this.topology !== 'isolated') {

      add(0, 6, true);

      add(8, 12, true);

      add(3, 15, true);
    }

    if (this.topology === 'connected') {

      add(1, 9, true);
      add(2, 10, true);
      add(4, 13, true);
      add(5, 16, true);
      add(7, 14, true);
      add(11, 17, true);
    }

    return edges;
  }

  private reachableCount(): number {

    const visited = new Set<string>([this.source]);

    const queue = [this.source];

    for (let i = 0; i < queue.length; i++) {

      const current = queue[i];

      for (const edge of this.edges) {

        let neighbor: string | null = null;

        if (edge.source === current) {
          neighbor = edge.target;
        }

        if (edge.target === current) {
          neighbor = edge.source;
        }

        if (neighbor === null || visited.has(neighbor)) {
          continue;
        }

        visited.add(neighbor);

        queue.push(neighbor);
      }
    }

    return visited.size;
  }

  // ======================================================
  // SIMULATION
  // ======================================================

  private reset(): void {

    this.pause();

    this.stopAnimations();

    this.randomState = this.seed >>> 0;

    this.round = 0;

    this.reached = new Set([this.source]);

    this.fresh = new Set();

    this.transmissions = [];

    this.edges = this.createEdges();

    this.history = [{
      round: 0,
      reached: 1,
      newCases: 0,
    }];

    this.renderGraph();

    this.renderChart();

    this.updateInterface();
  }

  private isFinished(): boolean {

    return (
      this.round >= MAX_ROUNDS ||
      this.reached.size >= this.reachableCount() ||
      this.probability === 0
    );
  }

  private step(): void {

    if (this.isFinished()) {

      this.pause();

      return;
    }

    const previous = new Set(this.reached);

    const next = new Set(previous);

    this.fresh.clear();

    this.transmissions = [];

    const probability = this.probability / 100;

    for (const edge of this.edges) {

      const a = previous.has(edge.source);

      const b = previous.has(edge.target);

      // Only informed-to-uninformed transmission.

      if (a === b) continue;

      const source = a ? edge.source : edge.target;

      const target = a ? edge.target : edge.source;

      const successful = this.random() < probability;

      if (!successful || next.has(target)) continue;

      next.add(target);

      this.fresh.add(target);

      this.transmissions.push({
        source,
        target,
      });
    }

    this.reached = next;

    this.round++;

    this.history.push({

      round: this.round,

      reached: this.reached.size,

      newCases: this.fresh.size,
    });

    this.renderGraph();

    this.renderChart();

    this.animateTransmissions();

    if (this.isFinished()) {

      this.pause();
    }

    this.updateInterface();
  }

  // ======================================================
  // PLAYBACK
  // ======================================================

  private play(): void {

    if (this.running || this.isFinished()) return;

    this.running = true;

    this.timer = window.setInterval(() => {

      const container = document.getElementById(
        'diffusion-pro-graph',
      );

      if (
        document.hidden ||
        !container?.closest('section.present')
      ) {

        this.pause();

        return;
      }

      this.step();

    }, this.interval);

    this.updateInterface();
  }

  private pause(): void {

    this.running = false;

    if (this.timer !== null) {

      window.clearInterval(this.timer);

      this.timer = null;
    }

    this.updateInterface();
  }

  // ======================================================
  // NETWORK VISUALIZATION
  // ======================================================

  private renderGraph(): void {

    this.stopAnimations();

    const container = document.getElementById(
      'diffusion-pro-graph',
    );

    if (!container) return;

    container.replaceChildren();

    const svg = d3.select(container)

      .append('svg')

      .attr('viewBox', '0 0 620 350')

      .attr('role', 'group')

      .attr('aria-label', 'Модель распространения информации');

    const background = svg.append('g');

    CENTERS.forEach(([x, y], group) => {

      background.append('circle')

        .attr('cx', x)
        .attr('cy', y)
        .attr('r', 88)

        .attr('fill', '#8b5cf6')
        .attr('fill-opacity', 0.035)

        .attr('stroke', '#8b5cf6')
        .attr('stroke-opacity', 0.25)
        .attr('stroke-dasharray', '4 6');

      background.append('text')

        .attr('x', x)
        .attr('y', y - 3)

        .attr('text-anchor', 'middle')
        .attr('font-size', 12)
        .attr('fill', '#94a3b8')

        .text(`GROUP 0${group + 1}`);

      const count = NODES.filter(node =>

        node.group === group &&
        this.reached.has(node.id),

      ).length;

      background.append('text')

        .attr('x', x)
        .attr('y', y + 16)

        .attr('text-anchor', 'middle')
        .attr('font-size', 13)
        .attr('fill', '#a78bfa')

        .text(`${count} / 6`);
    });

    svg.append('g')

      .selectAll('line')

      .data(this.edges)

      .join('line')

      .attr('x1', edge => POSITIONS.get(edge.source)!.x)
      .attr('y1', edge => POSITIONS.get(edge.source)!.y)

      .attr('x2', edge => POSITIONS.get(edge.target)!.x)
      .attr('y2', edge => POSITIONS.get(edge.target)!.y)

      .attr('stroke', edge => {

        if (
          this.reached.has(edge.source) &&
          this.reached.has(edge.target)
        ) {

          return COLORS.reached;
        }

        return edge.bridge
          ? COLORS.bridge
          : '#475569';
      })

      .attr('stroke-width', edge =>
        edge.bridge ? 2 : 1.4,
      )

      .attr('stroke-dasharray', edge =>
        edge.bridge ? '6 5' : null,
      )

      .attr('stroke-opacity', edge =>

        this.reached.has(edge.source) &&
        this.reached.has(edge.target)

          ? 0.65 : 0.24,
      );

    const vertices = svg.append('g')

      .selectAll('g.diffusion-pro-node')

      .data(NODES)

      .join('g')

      .attr('class', 'diffusion-pro-node')

      .attr('transform', node =>
        `translate(${node.x},${node.y})`,
      )

      .attr('tabindex', 0)

      .attr('role', 'button')

      .attr('aria-label', node =>
        `Выбрать источник ${node.id}`,
      )

      .attr('aria-pressed', node =>
        String(node.id === this.source),
      )

      .style('cursor', 'pointer');

    const color = (node: DiffusionNode): string => {

      if (node.id === this.source) return COLORS.source;

      if (this.fresh.has(node.id)) return COLORS.fresh;

      if (this.reached.has(node.id)) return COLORS.reached;

      return COLORS.waiting;
    };

    vertices.append('circle')

      .attr('r', 23)

      .attr('fill', color)

      .attr('fill-opacity', node =>
        this.reached.has(node.id) ? 0.12 : 0.035,
      );

    vertices.append('circle')

      .attr('class', 'diffusion-pro-core')

      .attr('r', node =>
        node.id === this.source ? 15 : 11,
      )

      .attr('fill', color)

      .attr('stroke', '#f8fafc')

      .attr('stroke-opacity', 0.3);

    vertices.append('text')

      .attr('text-anchor', 'middle')

      .attr('dy', '0.35em')

      .attr('font-size', 11)

      .attr('font-weight', 700)

      .attr('fill', node =>
        node.id === this.source ? '#111827' : '#ffffff',
      )

      .attr('pointer-events', 'none')

      .text(node => node.id);

    const selectSource = (node: DiffusionNode) => {

      this.source = node.id;

      this.reset();
    };

    vertices

      .on('click', (_, node) => selectSource(node))

      .on('keydown', (event: KeyboardEvent, node) => {

        if (
          event.key === 'Enter' ||
          event.key === ' '
        ) {

          event.preventDefault();

          event.stopPropagation();

          selectSource(node);

          container.querySelectorAll<SVGGElement>(
            '.diffusion-pro-node',
          )[NODES.indexOf(node)]?.focus();
        }
      });

    svg.append('g')

      .attr('class', 'diffusion-pro-pulses')

      .attr('pointer-events', 'none');

    if (!interactiveSceneActive(container)) {
      this.graphics?.destroy();
      this.graphics = null;
      return;
    }
    if (!this.ensureScene(container) || !this.sceneClass) return;
    try {
      this.graphics ??= new this.sceneClass(container, id => { this.source = id; this.reset(); });
      this.graphics.update(NODES, this.edges, this.source, this.reached, this.fresh, this.transmissions, this.interval);
    } catch (error) {
      this.graphics?.destroy();
      this.graphics = null;
      console.warn('[Diffusion3D] SVG fallback', error);
    }
  }

  // ======================================================
  // GSAP TRANSMISSION EFFECTS
  // ======================================================

  private animateTransmissions(): void {

    if (this.reducedMotion.matches) return;

    const layer = d3.select(
      '#diffusion-pro-graph .diffusion-pro-pulses',
    );

    const duration = Math.min(
      0.5,
      this.interval / 1000 * 0.75,
    );

    for (const transmission of this.transmissions) {

      const source = POSITIONS.get(transmission.source)!;

      const target = POSITIONS.get(transmission.target)!;

      const pulse = layer.append('circle')

        .attr('cx', source.x)

        .attr('cy', source.y)

        .attr('r', 5)

        .attr('fill', '#5eead4')

        .attr('class', 'diffusion-energy-pulse');

      const element = pulse.node();

      if (!element) continue;

      const animation = gsap.to(element, {

        attr: {
          cx: target.x,
          cy: target.y,
        },

        duration,

        ease: 'power2.inOut',

        onComplete: () => {

          pulse.remove();
        },
      });

      this.animations.push(animation);
    }
  }

  private stopAnimations(): void {

    this.animations.forEach(animation => {

      animation.kill();
    });

    this.animations = [];
  }

  // ======================================================
  // LIVE COVERAGE CHART
  // ======================================================

  private renderChart(): void {

    const container = document.getElementById(
      'diffusion-pro-chart',
    );

    if (!container) return;

    container.replaceChildren();

    const width = 600;

    const height = 110;

    const x = d3.scaleLinear()

      .domain([0, MAX_ROUNDS])

      .range([38, width - 14]);

    const y = d3.scaleLinear()

      .domain([0, TOTAL])

      .range([height - 24, 10]);

    const svg = d3.select(container)

      .append('svg')

      .attr('viewBox', `0 0 ${width} ${height}`)

      .attr('role', 'img')

      .attr('aria-label', 'График накопленного охвата');

    const grid = svg.append('g');

    [0, 6, 12, 18].forEach(value => {

      grid.append('line')

        .attr('x1', 38)

        .attr('x2', width - 14)

        .attr('y1', y(value))

        .attr('y2', y(value))

        .attr('stroke', '#475569')

        .attr('stroke-opacity', 0.35)

        .attr('stroke-dasharray', '3 5');

      grid.append('text')

        .attr('x', 31)

        .attr('y', y(value) + 4)

        .attr('text-anchor', 'end')

        .attr('font-size', 10)

        .attr('fill', '#94a3b8')

        .text(value);
    });

    [0, 5, 10, 15, 20, 25, 30].forEach(value => {

      grid.append('text')

        .attr('x', x(value))

        .attr('y', height - 5)

        .attr('text-anchor', 'middle')

        .attr('font-size', 10)

        .attr('fill', '#64748b')

        .text(value);
    });

    const area = d3.area<HistoryPoint>()

      .x(point => x(point.round))

      .y0(y(0))

      .y1(point => y(point.reached))

      .curve(d3.curveStepAfter);

    const line = d3.line<HistoryPoint>()

      .x(point => x(point.round))

      .y(point => y(point.reached))

      .curve(d3.curveStepAfter);

    svg.append('path')

      .datum(this.history)

      .attr('d', area)

      .attr('fill', '#8b5cf6')

      .attr('fill-opacity', 0.15);

    svg.append('path')

      .datum(this.history)

      .attr('d', line)

      .attr('fill', 'none')

      .attr('stroke', '#a78bfa')

      .attr('stroke-width', 2.5);

    svg.append('g')

      .selectAll('circle')

      .data(this.history)

      .join('circle')

      .attr('cx', point => x(point.round))

      .attr('cy', point => y(point.reached))

      .attr('r', 2.5)

      .attr('fill', '#c4b5fd');
  }

  // ======================================================
  // ANALYTICS AND INTERFACE
  // ======================================================

  private setText(id: string, value: string): void {

    const element = document.getElementById(id);

    if (element) element.textContent = value;
  }

  private updateInterface(): void {

    const coverage = this.reached.size / TOTAL * 100;

    const reachable = this.reachableCount();

    this.setText(
      'diffusion-pro-reached',
      `${this.reached.size}/${TOTAL}`,
    );

    this.setText(
      'diffusion-pro-coverage',
      `${coverage.toFixed(1)}%`,
    );

    this.setText(
      'diffusion-pro-round',
      `${this.round}/${MAX_ROUNDS}`,
    );

    this.setText(
      'diffusion-pro-new',
      `+${this.fresh.size}`,
    );

    this.setText(
      'diffusion-pro-source',
      this.source,
    );

    this.setText(
      'diffusion-pro-probability-value',
      `${this.probability}%`,
    );

    this.setText(
      'diffusion-pro-speed-value',
      `${(this.interval / 1000).toFixed(2)} с`,
    );

    this.setText(
      'diffusion-pro-reachable',
      `${reachable}/${TOTAL}`,
    );

    const probability = document.getElementById(
      'diffusion-pro-probability',
    ) as HTMLInputElement | null;

    if (probability) {
      probability.value = String(this.probability);
    }

    const speed = document.getElementById(
      'diffusion-pro-speed',
    ) as HTMLInputElement | null;

    if (speed) {
      speed.value = String(this.interval);
    }

    const seed = document.getElementById(
      'diffusion-pro-seed',
    ) as HTMLInputElement | null;

    if (seed && document.activeElement !== seed) {

      seed.value = String(this.seed);
    }

    const play = document.getElementById(
      'diffusion-pro-play',
    ) as HTMLButtonElement | null;

    const step = document.getElementById(
      'diffusion-pro-step',
    ) as HTMLButtonElement | null;

    if (play) {

      play.textContent = this.running

        ? 'Пауза'

        : this.round > 0
          ? 'Продолжить'
          : 'Запустить';

      play.disabled = this.isFinished();
    }

    if (step) {

      step.disabled = this.isFinished();
    }

    document.querySelectorAll<HTMLButtonElement>(
      '[data-diffusion-topology]',
    ).forEach(button => {

      const active =
        button.dataset.diffusionTopology === this.topology;

      button.classList.toggle('is-active', active);

      button.setAttribute(
        'aria-pressed',
        String(active),
      );
    });

    let status = 'READY';

    if (this.running) status = 'RUNNING';

    else if (this.round > 0) status = 'PAUSED';

    if (this.isFinished()) status = 'COMPLETE';

    this.setText('diffusion-pro-status', status);

    let insight = '';

    if (this.probability === 0) {

      insight =
        'Вероятность передачи равна нулю. ' +
        'Информация остаётся у источника.';

    } else if (this.reached.size === TOTAL) {

      insight =
        `Полный охват достигнут за ${this.round} раундов.`;

    } else if (this.reached.size === reachable) {

      insight =
        'Достигнут предел связности сети. ' +
        'Остальные участники недостижимы из источника.';

    } else if (this.round >= MAX_ROUNDS) {

      insight =
        `Эксперимент завершён. Охват: ${coverage.toFixed(1)}%.`;

    } else if (this.round === 0) {

      insight =
        'Выберите источник на графе, задайте параметры ' +
        'и запустите эксперимент.';

    } else if (this.fresh.size === 0) {

      insight =
        'На этом шаге новых получателей нет. ' +
        'Следующая попытка передачи может быть успешной.';

    } else {

      insight =
        `Раунд ${this.round}: новых получателей — ` +
        `${this.fresh.size}. ` +
        `Общий охват — ${coverage.toFixed(1)}%.`;
    }

    this.setText('diffusion-pro-insight', insight);
  }

  // ======================================================
  // LIFECYCLE
  // ======================================================

  destroy(): void {

    this.graphics?.destroy();
    this.graphics = null;

    this.pause();

    this.stopAnimations();

    this.controller?.abort();

    this.controller = null;

    document.getElementById('diffusion-pro-graph')
      ?.replaceChildren();

    document.getElementById('diffusion-pro-chart')
      ?.replaceChildren();
  }
}
