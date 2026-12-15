
import * as d3 from 'd3';
import type { GroupLab3D } from './GroupLab3D';
import { watchInteractiveScene, interactiveSceneActive } from './InteractiveSceneLifecycle';

interface GroupNode {
  id: number;
  group: number;
  x: number;
  y: number;
}

interface GroupLink {
  source: GroupNode;
  target: GroupNode;
  bridge: boolean;
}

const COLORS = [
  '#38bdf8',
  '#8b5cf6',
  '#2dd4bf',
];

const CENTERS = [
  [180, 125],
  [540, 125],
  [360, 310],
];

export class GroupLaboratory {

  private controller: AbortController | null = null;

  private graphics: GroupLab3D | null = null;
  private sceneClass: typeof GroupLab3D | null = null;
  private sceneLoading = false;
  private sceneFailed = false;

  private ensureScene(host: HTMLElement): boolean {
    if (!interactiveSceneActive(host) || !this.controller) return false;
    if (this.sceneClass) return true;
    if (this.sceneLoading || this.sceneFailed) return false;
    this.sceneLoading = true;
    const controller = this.controller;
    void import('./GroupLab3D').then(module => {
      this.sceneClass = module.GroupLab3D;
    }).catch(error => {
      this.sceneFailed = true;
      console.warn('[GroupLab3D] SVG fallback', error);
    }).finally(() => {
      this.sceneLoading = false;
      if (this.controller === controller && !controller.signal.aborted && interactiveSceneActive(host)) this.render();
      else if (this.controller && !this.controller.signal.aborted) {
        const current = document.getElementById('group-lab-canvas');
        if (current && interactiveSceneActive(current)) this.render();
      }
    });
    return false;
  }


  private members = 6;

  private cohesion = 50;

  private bridges = 3;

  private selected: number | null = null;

  private nodes: GroupNode[] = [];

  private links: GroupLink[] = [];

  initialize(): void {

    this.destroy();

    const container = document.getElementById(
      'group-lab-canvas',
    );

    if (!container) return;

    this.controller = new AbortController();

    const signal = this.controller.signal;
    const sceneHost = document.getElementById('group-lab-canvas')!;
    watchInteractiveScene(sceneHost, signal, () => {
      if (!interactiveSceneActive(sceneHost)) {
        this.graphics?.destroy();
        this.graphics = null;
      } else if (!this.graphics && !this.sceneFailed) {
        this.render();
      }
    });

    const controls = [
      'group-members-control',
      'group-cohesion-control',
      'group-bridges-control',
    ];

    controls.forEach(id => {

      document.getElementById(id)
        ?.addEventListener('input', () => {

          this.readControls();

          this.generate();

        }, { signal });
    });

    document.querySelectorAll<HTMLButtonElement>(
      '[data-group-scenario]',
    ).forEach(button => {

      button.addEventListener('click', () => {

        this.applyScenario(
          button.dataset.groupScenario ?? '',
        );

      }, { signal });
    });

    document.getElementById('group-lab-reset')
      ?.addEventListener('click', () => {

        this.applyScenario('balanced');

      }, { signal });

    this.applyScenario('balanced');
  }

  // ======================================================
  // MODEL PARAMETERS
  // ======================================================

  private readValue(
    id: string,
    fallback: number,
  ): number {

    const input = document.getElementById(
      id,
    ) as HTMLInputElement | null;

    const value = Number(input?.value ?? fallback);

    return Number.isFinite(value)
      ? value
      : fallback;
  }

  private readControls(): void {

    this.members = Math.round(Math.max(3, Math.min(
      12,
      this.readValue('group-members-control', 6),
    )));

    this.cohesion = Math.max(0, Math.min(
      100,
      this.readValue('group-cohesion-control', 50),
    ));

    this.bridges = Math.round(Math.max(0, Math.min(
      9,
      this.readValue('group-bridges-control', 3),
    )));

    this.selected = null;
  }

  private syncControls(): void {

    const values: Record<string, number> = {

      'group-members-control': this.members,

      'group-cohesion-control': this.cohesion,

      'group-bridges-control': this.bridges,
    };

    Object.entries(values).forEach(([id, value]) => {

      const input = document.getElementById(
        id,
      ) as HTMLInputElement | null;

      if (input) {

        input.value = String(value);
      }

      this.setText(

        `${id}-value`,

        String(value) +
          (id.includes('cohesion') ? '%' : ''),
      );
    });
  }

  // ======================================================
  // EXPERIMENT SCENARIOS
  // ======================================================

  private applyScenario(scenario: string): void {

    switch (scenario) {

      case 'isolated':

        this.members = 6;

        this.cohesion = 80;

        this.bridges = 0;

        break;

      case 'integrated':

        this.members = 8;

        this.cohesion = 70;

        this.bridges = 9;

        break;

      case 'fragmented':

        this.members = 8;

        this.cohesion = 10;

        this.bridges = 1;

        break;

      default:

        this.members = 6;

        this.cohesion = 50;

        this.bridges = 3;
    }

    this.selected = null;

    this.generate();
  }

  // ======================================================
  // GRAPH GENERATION
  // ======================================================

  private generate(): void {

    this.nodes = [];

    this.links = [];

    for (let group = 0; group < 3; group++) {

      const [cx, cy] = CENTERS[group];

      for (let i = 0; i < this.members; i++) {

        const angle =
          i * Math.PI * 2 / this.members;

        this.nodes.push({

          id: group * this.members + i,

          group,

          x: cx + Math.cos(angle) * 76,

          y: cy + Math.sin(angle) * 76,
        });
      }
    }

    for (let i = 0; i < this.nodes.length; i++) {

      for (let j = i + 1; j < this.nodes.length; j++) {

        const a = this.nodes[i];

        const b = this.nodes[j];

        if (a.group !== b.group) continue;

        // Deterministic threshold for reproducible experiments.

        const threshold =
          ((i * 37 + j * 19 + 13) % 100);

        if (threshold >= this.cohesion) continue;

        this.links.push({

          source: a,

          target: b,

          bridge: false,
        });
      }
    }

    for (let i = 0; i < this.bridges; i++) {

      const group = i % 3;

      const offset = Math.floor(i / 3);

      const source =
        this.nodes[group * this.members + offset];

      const target =
        this.nodes[
          ((group + 1) % 3) * this.members + offset
        ];

      this.links.push({

        source,

        target,

        bridge: true,
      });
    }

    this.syncControls();

    this.render();

    this.updateMetrics();
  }

  // ======================================================
  // GRAPH ANALYTICS
  // ======================================================

  private adjacency(): Map<number, Set<number>> {

    const map = new Map<number, Set<number>>();

    this.nodes.forEach(node => {

      map.set(node.id, new Set());
    });

    this.links.forEach(link => {

      map.get(link.source.id)?.add(link.target.id);

      map.get(link.target.id)?.add(link.source.id);
    });

    return map;
  }

  private reachable(
    source: number,
    adjacency = this.adjacency(),
  ): Set<number> {

    const visited = new Set<number>([source]);

    const queue = [source];

    while (queue.length) {

      const current = queue.shift()!;

      for (const neighbor of adjacency.get(current) ?? []) {

        if (visited.has(neighbor)) continue;

        visited.add(neighbor);

        queue.push(neighbor);
      }
    }

    return visited;
  }

  private countComponents(): number {

    const adjacency = this.adjacency();

    const visited = new Set<number>();

    let components = 0;

    this.nodes.forEach(node => {

      if (visited.has(node.id)) return;

      components++;

      this.reachable(node.id, adjacency)
        .forEach(id => visited.add(id));
    });

    return components;
  }

  private updateMetrics(): void {

    const internal = this.links.filter(
      link => !link.bridge,
    ).length;

    const possible =
      3 * this.members * (this.members - 1) / 2;

    const density = possible > 0
      ? internal / possible * 100
      : 0;

    const components = this.countComponents();

    this.setText(
      'group-lab-members',
      String(this.nodes.length),
    );

    this.setText(
      'group-lab-groups',
      '3',
    );

    this.setText(
      'group-lab-links',
      String(this.links.length),
    );

    this.setText(
      'group-lab-density',
      density.toFixed(1) + '%',
    );

    this.setText(
      'group-lab-components',
      String(components),
    );

    this.setText(
      'group-lab-bridges',
      String(this.bridges),
    );

    let insight = '';

    if (this.bridges === 0) {

      insight =
        'Межгрупповые связи отсутствуют. ' +
        'Общение ограничено отдельными группами.';

    } else if (components === 1) {

      insight =
        'Все участники достижимы друг из друга. ' +
        'Сеть образует единую связную систему.';

    } else {

      insight =
        `Сеть разделена на ${components} компонент. ` +
        'Не все участники могут обмениваться информацией.';
    }

    this.setText('group-lab-insight', insight);

    this.updateSelection();
  }

  private updateSelection(): void {

    if (this.selected === null) {

      this.setText(

        'group-lab-selection',

        'Выберите участника на диаграмме.',
      );

      return;
    }

    const node = this.nodes.find(
      item => item.id === this.selected,
    );

    if (!node) return;

    const neighbors =
      this.adjacency().get(node.id)?.size ?? 0;

    const reached = this.reachable(node.id).size;

    this.setText(

      'group-lab-selection',

      `Участник ${node.id + 1} · ` +
      `Прямых связей: ${neighbors} · ` +
      `Достижимо: ${reached}/${this.nodes.length}`,
    );
  }

  // ======================================================
  // VISUALIZATION
  // ======================================================

  private render(): void {

    const container = document.getElementById(
      'group-lab-canvas',
    );

    if (!container) return;

    this.graphics?.destroy();
    this.graphics = null;
    container.replaceChildren();

    const svg = d3.select(container)

      .append('svg')

      .attr('viewBox', '0 0 720 420')

      .attr('preserveAspectRatio', 'xMidYMid meet')

      .attr('role', 'group')

      .attr('aria-label', 'Интерактивная модель социальных групп');

    const halos = svg.append('g');

    CENTERS.forEach(([x, y], group) => {

      halos.append('circle')

        .attr('cx', x)

        .attr('cy', y)

        .attr('r', 99)

        .attr('fill', COLORS[group])

        .attr('fill-opacity', 0.035)

        .attr('stroke', COLORS[group])

        .attr('stroke-opacity', 0.25)

        .attr('stroke-dasharray', '4 6');

      halos.append('text')

        .attr('x', x)

        .attr('y', y - 4)

        .attr('text-anchor', 'middle')

        .attr('font-size', 14)

        .attr('font-weight', 700)

        .attr('fill', COLORS[group])

        .text(`GROUP 0${group + 1}`);

      halos.append('text')

        .attr('x', x)

        .attr('y', y + 17)

        .attr('text-anchor', 'middle')

        .attr('font-size', 11)

        .attr('fill', '#94a3b8')

        .text(`${this.members} участников`);
    });

    const links = svg.append('g')

      .selectAll('line')

      .data(this.links)

      .join('line')

      .attr('x1', link => link.source.x)

      .attr('y1', link => link.source.y)

      .attr('x2', link => link.target.x)

      .attr('y2', link => link.target.y)

      .attr('stroke', link =>

        link.bridge
          ? '#fbbf24'
          : COLORS[link.source.group],
      )

      .attr('stroke-width', link =>
        link.bridge ? 2.4 : 1.4,
      )

      .attr('stroke-dasharray', link =>
        link.bridge ? '6 5' : null,
      );

    const vertices = svg.append('g')

      .selectAll('g.participant')

      .data(this.nodes)

      .join('g')

      .attr('class', 'participant')

      .attr('transform', node =>
        `translate(${node.x},${node.y})`,
      )

      .attr('tabindex', 0)

      .attr('role', 'button')

      .attr('aria-label', node =>
        `Участник ${node.id + 1}`,
      )

      .style('cursor', 'pointer');

    vertices.append('circle')

      .attr('r', 18)

      .attr('fill', node => COLORS[node.group])

      .attr('fill-opacity', 0.09);

    vertices.append('circle')

      .attr('class', 'group-node-core')

      .attr('r', 8)

      .attr('fill', node => COLORS[node.group])

      .attr('stroke', '#f8fafc')

      .attr('stroke-opacity', 0.25);

    vertices.append('title')

      .text(node =>
        `Участник ${node.id + 1}`,
      );

    const highlight = () => {

      const adjacency = this.adjacency();

      const neighbors = this.selected === null
        ? new Set<number>()
        : adjacency.get(this.selected) ?? new Set<number>();

      vertices

        .attr('opacity', node =>

          this.selected === null ||
          node.id === this.selected ||
          neighbors.has(node.id)

            ? 1 : 0.18,
        )

        .attr('aria-pressed', node =>
          String(node.id === this.selected),
        );

      vertices.select('.group-node-core')

        .attr('r', node =>
          node.id === this.selected ? 13 : 8,
        );

      links.attr('stroke-opacity', link => {

        if (this.selected === null) {

          return link.bridge ? 0.85 : 0.4;
        }

        return (
          link.source.id === this.selected ||
          link.target.id === this.selected
        ) ? 1 : 0.06;
      });

      this.graphics?.highlight(this.selected, neighbors);
      this.updateSelection();
    };

    const select = (node: GroupNode) => {

      this.selected =
        this.selected === node.id
          ? null
          : node.id;

      highlight();
    };

    vertices

      .on('click', (_, node) => select(node))

      .on('keydown', (event: KeyboardEvent, node) => {

        if (
          event.key === 'Enter' ||
          event.key === ' '
        ) {

          event.preventDefault();

          event.stopPropagation();

          select(node);
        }
      });

    highlight();
    if (!interactiveSceneActive(container)) return;
    if (!this.ensureScene(container) || !this.sceneClass) return;
    try {
      this.graphics = new this.sceneClass(container, this.nodes, this.links, id => {
        const node = this.nodes.find(item => item.id === id);
        if (node) select(node);
      });
      highlight();
    } catch (error) { console.warn("GroupLab3D fallback", error); }
  }

  private setText(
    id: string,
    value: string,
  ): void {

    const element = document.getElementById(id);

    if (element) {

      element.textContent = value;
    }
  }

  destroy(): void {

    this.graphics?.destroy();
    this.graphics = null;
    this.controller?.abort();

    this.controller = null;

    this.nodes = [];

    this.links = [];

    this.selected = null;

    document.getElementById('group-lab-canvas')
      ?.replaceChildren();
  }
}
