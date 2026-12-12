
import * as d3 from 'd3';

import {
  DEFAULT_CONFIG,
  type Experiment,
  type NetworkConfig,
  type SandboxNetwork,
  type SimulationState,
} from './sandbox/types';

import {
  NetworkGenerator,
  SCENARIOS,
} from './sandbox/NetworkGenerator';

import { ResearchAnalytics } from './sandbox/ResearchAnalytics';
import { SimulationEngine } from './sandbox/SimulationEngine';
import { GraphRenderer } from './sandbox/GraphRenderer';
import { ExperimentStorage } from './sandbox/ExperimentStorage';

type Mode = 'explore' | 'edit' | 'simulate';

export class ResearchSimulator {
  private controller: AbortController | null = null;

  private readonly renderer = new GraphRenderer();

  private network: SandboxNetwork =
    NetworkGenerator.generate(DEFAULT_CONFIG);

  private state: SimulationState =
    SimulationEngine.create(this.network);

  private mode: Mode = 'explore';

  private selected: number | null = null;

  private pending: number | null = null;

  private probability = 50;

  private timer: number | null = null;

  initialize(): void {
    this.destroy();

    if (!document.getElementById('research-network')) {
      return;
    }

    this.controller = new AbortController();

    const signal = this.controller.signal;

    const bind = (id: string, callback: () => void) => {
      document.getElementById(id)
        ?.addEventListener('click', callback, { signal });
    };

    const controls = [
      ['research-nodes', false],
      ['research-groups', false],
      ['research-probability', true],
      ['research-bridges', true],
      ['sandbox-transmission', true],
    ] as const;

    controls.forEach(([id, percentage]) => {
      const input = document.getElementById(id) as HTMLInputElement | null;

      input?.addEventListener('input', () => {
        this.setText(
          `${id}-value`,
          input.value + (percentage ? '%' : ''),
        );

        if (id === 'sandbox-transmission') {
          this.pause();
          this.probability = Number(input.value);
          this.refresh();
        }
      }, { signal });
    });

    document.querySelectorAll<HTMLButtonElement>(
      '[data-sandbox-mode]',
    ).forEach(button => {
      button.addEventListener('click', () => {
        this.setMode(button.dataset.sandboxMode as Mode);
      }, { signal });
    });

    document.querySelectorAll<HTMLButtonElement>(
      '[data-sandbox-scenario]',
    ).forEach(button => {
      button.addEventListener('click', () => {
        const config =
          SCENARIOS[button.dataset.sandboxScenario ?? ''];

        if (config) this.generate(config);
      }, { signal });
    });

    bind('research-generate', () => {
      this.generate(this.readConfig());
    });

    bind('sandbox-new-seed', () => {
      const config = this.readConfig();

      config.seed = (config.seed + 1) >>> 0;

      this.generate(config);
    });

    bind('sandbox-play', () => {
      if (this.timer !== null) {
        this.pause();
      } else {
        this.play();
      }
    });

    bind('sandbox-step', () => {
      this.pause();
      this.setMode('simulate');
      this.step();
    });

    bind('sandbox-reset', () => {
      this.pause();

      this.state = SimulationEngine.create(
        this.network,
        this.state.source,
      );

      this.refresh();
    });

    bind('sandbox-save', () => {
      try {
        ExperimentStorage.save(this.snapshot());

        this.setText(
          'sandbox-insight',
          'Эксперимент сохранён в браузере.',
        );
      } catch {
        this.setText(
          'sandbox-insight',
          'Не удалось сохранить эксперимент.',
        );
      }
    });

    bind('sandbox-load', () => {
      const experiment = ExperimentStorage.load();

      if (!experiment) {
        this.setText(
          'sandbox-insight',
          'Сохранённый эксперимент отсутствует.',
        );

        return;
      }

      this.pause();

      this.network = experiment.network;
      this.state = experiment.simulation;
      this.probability = experiment.probability;

      this.selected = null;
      this.pending = null;

      this.mode = 'simulate';

      this.syncControls();
      this.mountGraph();
      this.refresh();
    });

    bind('sandbox-json', () => {
      ExperimentStorage.exportJSON(this.snapshot());
    });

    bind('sandbox-csv', () => {
      ExperimentStorage.exportCSV(this.snapshot());
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.pause();
    }, { signal });

    this.mode = 'explore';

    this.generate(DEFAULT_CONFIG);
  }

  private read(id: string, fallback: number): number {
    const input = document.getElementById(id) as HTMLInputElement | null;

    const value = input ? Number(input.value) : fallback;

    return Number.isFinite(value) ? value : fallback;
  }

  private readConfig(): NetworkConfig {
    return {
      count: Math.max(
        12,
        Math.min(72, Math.floor(this.read('research-nodes', 36))),
      ),

      groups: Math.max(
        1,
        Math.min(5, Math.floor(this.read('research-groups', 3))),
      ),

      cohesion: Math.max(
        0,
        Math.min(100, this.read('research-probability', 30)),
      ),

      bridges: Math.max(
        0,
        Math.min(30, this.read('research-bridges', 5)),
      ),

      seed: Math.max(
        0,
        Math.min(
          4294967295,
          Math.floor(this.read('sandbox-seed', 2026)),
        ),
      ),
    };
  }

  private syncControls(): void {
    const config = this.network.config;

    const values: [string, number, boolean][] = [
      ['research-nodes', config.count, false],
      ['research-groups', config.groups, false],
      ['research-probability', config.cohesion, true],
      ['research-bridges', config.bridges, true],
      ['sandbox-seed', config.seed, false],
      ['sandbox-transmission', this.probability, true],
    ];

    for (const [id, value, percentage] of values) {
      const input = document.getElementById(id) as HTMLInputElement | null;

      if (input) input.value = String(value);

      this.setText(
        `${id}-value`,
        String(value) + (percentage ? '%' : ''),
      );
    }
  }

  private generate(config: NetworkConfig): void {
    this.pause();

    this.network = NetworkGenerator.generate(config);

    this.state = SimulationEngine.create(this.network);

    this.selected = null;
    this.pending = null;

    this.syncControls();
    this.mountGraph();
    this.refresh();
  }

  private mountGraph(): void {
    this.renderer.mount(
      this.network,
      id => this.selectNode(id),
    );
  }

  private setMode(mode: Mode): void {
    this.pause();

    this.mode = mode;
    this.pending = null;

    this.refresh();
  }

  private selectNode(id: number): void {
    this.selected = id;

    if (this.mode === 'simulate') {
      this.pause();

      this.state = SimulationEngine.create(
        this.network,
        id,
      );
    }

    if (this.mode === 'edit') {
      if (this.pending === null) {
        this.pending = id;
      } else {
        const source = this.pending;

        this.pending = null;

        if (source !== id) {
          this.toggleEdge(source, id);
        }
      }
    }

    this.refresh();
  }

  private toggleEdge(a: number, b: number): void {
    this.pause();

    const index = this.network.edges.findIndex(
      edge =>
        (edge.source === a && edge.target === b) ||
        (edge.source === b && edge.target === a),
    );

    if (index >= 0) {
      this.network.edges.splice(index, 1);
    } else {
      this.network.edges.push({
        source: Math.min(a, b),
        target: Math.max(a, b),
      });
    }

    this.state = SimulationEngine.create(
      this.network,
      this.state.source,
    );

    this.mountGraph();
  }

  private finished(): boolean {
    const reachable = ResearchAnalytics.distances(
      ResearchAnalytics.adjacency(this.network),
      this.state.source,
    ).size;

    return (
      this.state.round >= SimulationEngine.MAX_ROUNDS ||
      this.state.reached.length >= reachable ||
      this.probability <= 0
    );
  }

  private step(): void {
    if (this.finished()) {
      this.pause();
      return;
    }

    this.state = SimulationEngine.step(
      this.network,
      this.state,
      this.probability,
    );

    if (this.finished()) this.pause();

    this.refresh();
  }

  private play(): void {
    if (this.finished()) return;

    this.setMode('simulate');

    this.timer = window.setInterval(() => {
      const container =
        document.getElementById('research-network');

      if (
        document.hidden ||
        !container?.closest('section.present')
      ) {
        this.pause();
        return;
      }

      this.step();
    }, 550);

    this.refresh();
  }

  private pause(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }

    this.setText('sandbox-play', 'Запустить');
  }

  private snapshot(): Experiment {
    return {
      version: 1,
      network: this.network,
      simulation: this.state,
      probability: this.probability,
    };
  }

  private renderChart(): void {
    const container =
      document.getElementById('sandbox-chart');

    if (!container) return;

    container.replaceChildren();

    const width = 600;
    const height = 65;

    const x = d3.scaleLinear()
      .domain([0, SimulationEngine.MAX_ROUNDS])
      .range([8, width - 8]);

    const y = d3.scaleLinear()
      .domain([0, this.network.nodes.length])
      .range([height - 6, 6]);

    const svg = d3.select(container)
      .append('svg')
      .attr('viewBox', `0 0 ${width} ${height}`);

    for (const fraction of [0.25, 0.5, 0.75, 1]) {
      const value = y(
        this.network.nodes.length * fraction,
      );

      svg.append('line')
        .attr('x1', 8)
        .attr('x2', width - 8)
        .attr('y1', value)
        .attr('y2', value)
        .attr('stroke', '#64748b')
        .attr('stroke-opacity', 0.2)
        .attr('stroke-dasharray', '3 5');
    }

    const area = d3.area<number>()
      .x((_, index) => x(index))
      .y0(y(0))
      .y1(value => y(value))
      .curve(d3.curveStepAfter);

    const line = d3.line<number>()
      .x((_, index) => x(index))
      .y(value => y(value))
      .curve(d3.curveStepAfter);

    svg.append('path')
      .datum(this.state.history)
      .attr('d', area)
      .attr('fill', '#2dd4bf')
      .attr('fill-opacity', 0.12);

    svg.append('path')
      .datum(this.state.history)
      .attr('d', line)
      .attr('stroke', '#2dd4bf')
      .attr('stroke-width', 2.5)
      .attr('fill', 'none');

    svg.append('g')
      .selectAll('circle')
      .data(this.state.history)
      .join('circle')
      .attr('cx', (_, index) => x(index))
      .attr('cy', value => y(value))
      .attr('r', 2.5)
      .attr('fill', '#5eead4');
  }

  private refresh(): void {
    const metrics = ResearchAnalytics.calculate(
      this.network,
    );

    const coverage =
      this.state.reached.length / metrics.nodes * 100;

    const values: Record<string, string> = {
      'research-edge-count': String(metrics.edges),
      'research-average': metrics.averageDegree.toFixed(2),
      'research-density': metrics.density.toFixed(1) + '%',
      'research-components': String(metrics.components),

      'sandbox-bridges': String(metrics.bridges),

      'sandbox-largest':
        `${metrics.largestComponent}/${metrics.nodes}`,

      'sandbox-centralization':
        metrics.centralization.toFixed(1) + '%',

      'sandbox-distance':
        metrics.averageDistance?.toFixed(2) ?? '—',

      'sandbox-diameter':
        String(metrics.diameter ?? '—'),

      'sandbox-coverage':
        coverage.toFixed(1) + '%',

      'sandbox-round':
        `${this.state.round}/30`,

      'sandbox-reached':
        `${this.state.reached.length}/${metrics.nodes}`,

      'sandbox-play':
        this.timer !== null ? 'Пауза' : 'Запустить',

      'sandbox-status':
        this.timer !== null
          ? 'RUNNING'
          : this.mode.toUpperCase(),
    };

    Object.entries(values).forEach(([id, value]) => {
      this.setText(id, value);
    });

    document.querySelectorAll<HTMLButtonElement>(
      '[data-sandbox-mode]',
    ).forEach(button => {
      button.setAttribute(
        'aria-pressed',
        String(button.dataset.sandboxMode === this.mode),
      );
    });

    document.querySelectorAll<HTMLElement>(
      '[data-sandbox-panel]',
    ).forEach(panel => {
      panel.hidden = panel.dataset.sandboxPanel !== this.mode;
    });

    for (const id of ['sandbox-play', 'sandbox-step']) {
      const button = document.getElementById(id) as HTMLButtonElement | null;

      if (button) button.disabled = this.finished();
    }

    this.renderer.update(
      this.state,
      this.selected,
      this.pending,
      this.mode === 'simulate',
    );

    this.renderChart();

    let insight = '';

    if (this.mode === 'edit') {
      insight = this.pending === null
        ? 'Выберите два узла, чтобы добавить или удалить связь.'
        : `Участник ${this.pending + 1} выбран. Выберите второй узел.`;
    } else if (this.mode === 'simulate') {
      insight =
        `Источник: участник ${this.state.source + 1}. ` +
        `Охват: ${coverage.toFixed(1)}%. ` +
        (this.finished()
          ? 'Эксперимент завершён.'
          : 'Выберите источник или запустите симуляцию.');
    } else if (this.selected !== null) {
      const node = this.network.nodes.find(
        node => node.id === this.selected,
      );

      if (node) {
        const degree = ResearchAnalytics.adjacency(
          this.network,
        ).get(node.id)?.size ?? 0;

        insight =
          `Участник ${node.id + 1} · ` +
          `Сообщество ${node.group + 1} · ` +
          `Прямых связей: ${degree}.`;
      }
    } else {
      insight =
        `Сеть содержит ${metrics.components} ` +
        'компонента(ов) связности. ' +
        `Межгрупповых связей: ${metrics.bridges}.`;
    }

    this.setText('sandbox-insight', insight);
  }

  private setText(id: string, value: string): void {
    const element = document.getElementById(id);

    if (element) element.textContent = value;
  }

  destroy(): void {
    this.pause();

    this.controller?.abort();
    this.controller = null;

    this.renderer.destroy();

    document.getElementById('sandbox-chart')
      ?.replaceChildren();
  }
}
