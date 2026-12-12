
import * as d3 from 'd3';
import { gsap } from 'gsap';

type ModelType =
  | 'hierarchical'
  | 'horizontal'
  | 'matrix';

interface OrgNode {
  id: string;
  label: string;
  x: number;
  y: number;
  color?: string;
}

type OrgEdge = [string, string];

interface OrgModel {
  name: string;
  description: string;
  advantage: string;
  limitation: string;
  nodes: OrgNode[];
  edges: OrgEdge[];
}

const MINT = '#2dd4bf';
const CYAN = '#38bdf8';
const VIOLET = '#a78bfa';
const AMBER = '#fbbf24';

const MODELS: Record<ModelType, OrgModel> = {

  hierarchical: {
    name: 'Иерархическая',

    description:
      'Полномочия распределены по уровням управления.',

    advantage:
      'Чёткое распределение ответственности.',

    limitation:
      'Возможны задержки при принятии решений.',

    nodes: [
      { id: 'a', label: 'Руководитель', x: 360, y: 55 },
      { id: 'b', label: 'Отдел A', x: 180, y: 175 },
      { id: 'c', label: 'Отдел B', x: 540, y: 175 },
      { id: 'd', label: 'Группа 1', x: 90, y: 315 },
      { id: 'e', label: 'Группа 2', x: 270, y: 315 },
      { id: 'f', label: 'Группа 3', x: 450, y: 315 },
      { id: 'g', label: 'Группа 4', x: 630, y: 315 },
    ],

    edges: [
      ['a', 'b'],
      ['a', 'c'],
      ['b', 'd'],
      ['b', 'e'],
      ['c', 'f'],
      ['c', 'g'],
    ],
  },

  horizontal: {
    name: 'Горизонтальная',

    description:
      'Меньше уровней управления, больше прямого взаимодействия команд.',

    advantage:
      'Гибкость и быстрый обмен информацией.',

    limitation:
      'Необходима эффективная координация участников.',

    nodes: [
      { id: 'a', label: 'Координатор', x: 360, y: 65 },
      { id: 'b', label: 'Команда A', x: 100, y: 200 },
      { id: 'c', label: 'Команда B', x: 275, y: 200 },
      { id: 'd', label: 'Команда C', x: 450, y: 200 },
      { id: 'e', label: 'Команда D', x: 625, y: 200 },
      { id: 'f', label: 'Общая цель', x: 360, y: 335 },
    ],

    edges: [
      ['a', 'b'],
      ['a', 'c'],
      ['a', 'd'],
      ['a', 'e'],
      ['b', 'c'],
      ['c', 'd'],
      ['d', 'e'],
      ['b', 'f'],
      ['c', 'f'],
      ['d', 'f'],
      ['e', 'f'],
    ],
  },

  matrix: {
    name: 'Матричная',

    description:
      'Участники связаны одновременно с функциональными подразделениями и проектами.',

    advantage:
      'Совместное использование знаний и ресурсов.',

    limitation:
      'Возможны конфликты полномочий и приоритетов.',

    nodes: [
      {
        id: 'a',
        label: 'Руководство',
        x: 360,
        y: 45,
      },
      {
        id: 'b',
        label: 'Функция A',
        x: 190,
        y: 145,
        color: CYAN,
      },
      {
        id: 'c',
        label: 'Функция B',
        x: 530,
        y: 145,
        color: CYAN,
      },
      {
        id: 'd',
        label: 'Специалист 1',
        x: 120,
        y: 245,
      },
      {
        id: 'e',
        label: 'Специалист 2',
        x: 360,
        y: 245,
      },
      {
        id: 'f',
        label: 'Специалист 3',
        x: 600,
        y: 245,
      },
      {
        id: 'g',
        label: 'Проект X',
        x: 190,
        y: 345,
        color: VIOLET,
      },
      {
        id: 'h',
        label: 'Проект Y',
        x: 530,
        y: 345,
        color: VIOLET,
      },
    ],

    edges: [
      ['a', 'b'],
      ['a', 'c'],
      ['b', 'd'],
      ['b', 'e'],
      ['c', 'f'],
      ['d', 'g'],
      ['e', 'g'],
      ['e', 'h'],
      ['f', 'h'],
    ],
  },
};

export class OrganizationVisualizations {

  private controller: AbortController | null = null;

  private timeline: gsap.core.Timeline | null = null;

  private readonly reducedMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  );

  initialize(): void {
    this.destroy();

    this.controller = new AbortController();

    this.mountHierarchy();

    this.mountUniversity();

    this.mountModelSwitcher();
  }

  private createSVG(container: HTMLElement) {

    container.replaceChildren();

    return d3.select(container)
      .append('svg')
      .attr('viewBox', '0 0 720 400')
      .attr('preserveAspectRatio', 'xMidYMid meet');
  }

  private drawStructure(
    container: HTMLElement,
    nodes: OrgNode[],
    edges: OrgEdge[],
    animate = false,
  ): void {

    if (animate) {
      this.timeline?.kill();
    }

    const svg = this.createSVG(container);

    const map = new Map(
      nodes.map(node => [node.id, node]),
    );

    const links = svg.append('g')
      .selectAll('line')
      .data(edges)
      .join('line')
      .attr('x1', edge => map.get(edge[0])!.x)
      .attr('y1', edge => map.get(edge[0])!.y)
      .attr('x2', edge => map.get(edge[1])!.x)
      .attr('y2', edge => map.get(edge[1])!.y)
      .attr('stroke', MINT)
      .attr('stroke-opacity', 0.35)
      .attr('stroke-width', 1.8);

    const vertices = svg.append('g')
      .selectAll('g.org-node')
      .data(nodes)
      .join('g')
      .attr('class', 'org-node')
      .attr('transform', node =>
        `translate(${node.x},${node.y})`,
      );

    vertices.append('rect')
      .attr('x', -78)
      .attr('y', -24)
      .attr('width', 156)
      .attr('height', 48)
      .attr('rx', 12)
      .attr('fill', '#0b1020')
      .attr('stroke', node => node.color ?? MINT)
      .attr('stroke-opacity', 0.55);

    vertices.append('rect')
      .attr('x', -78)
      .attr('y', -24)
      .attr('width', 156)
      .attr('height', 48)
      .attr('rx', 12)
      .attr('fill', node => node.color ?? MINT)
      .attr('fill-opacity', 0.07);

    vertices.append('text')
      .attr('text-anchor', 'middle')
      .attr('y', 5)
      .attr('font-size', 15)
      .attr('font-weight', 600)
      .text(node => node.label);

    if (animate && !this.reducedMotion.matches) {

      this.timeline = gsap.timeline();

      this.timeline.fromTo(
        links.nodes(),
        { opacity: 0 },
        {
          opacity: 1,
          duration: 0.6,
          stagger: 0.035,
          ease: 'power2.out',
        },
        0,
      );

      this.timeline.fromTo(
        vertices.nodes(),
        { opacity: 0 },
        {
          opacity: 1,
          duration: 0.65,
          stagger: 0.06,
          ease: 'power3.out',
        },
        0.08,
      );
    }
  }

  private mountHierarchy(): void {

    const container = document.getElementById(
      'organization-hierarchy',
    );

    if (!container) return;

    const model = MODELS.hierarchical;

    this.drawStructure(
      container,
      model.nodes,
      model.edges,
    );
  }

  private mountModelSwitcher(): void {

    const buttons = document.querySelectorAll<HTMLButtonElement>(
      '[data-org-model]',
    );

    buttons.forEach(button => {

      button.addEventListener('click', () => {

        const model = button.dataset.orgModel;

        if (
          model === 'hierarchical' ||
          model === 'horizontal' ||
          model === 'matrix'
        ) {
          this.renderModel(model, true);
        }

      }, {
        signal: this.controller?.signal,
      });
    });

    this.renderModel('hierarchical', false);
  }

  private renderModel(
    type: ModelType,
    animate: boolean,
  ): void {

    const container = document.getElementById(
      'organization-model',
    );

    if (!container) return;

    const model = MODELS[type];

    this.drawStructure(
      container,
      model.nodes,
      model.edges,
      animate,
    );

    this.setText('org-model-name', model.name);

    this.setText(
      'org-model-description',
      model.description,
    );

    this.setText(
      'org-model-advantage',
      model.advantage,
    );

    this.setText(
      'org-model-limitation',
      model.limitation,
    );

    document.querySelectorAll<HTMLButtonElement>(
      '[data-org-model]',
    ).forEach(button => {

      button.setAttribute(
        'aria-pressed',
        String(button.dataset.orgModel === type),
      );
    });
  }

  private mountUniversity(): void {

    const container = document.getElementById(
      'university-network',
    );

    if (!container) return;

    const svg = this.createSVG(container);

    const nodes = [
      {
        label: 'Администрация',
        x: 140,
        y: 70,
        color: MINT,
      },
      {
        label: 'Факультеты',
        x: 580,
        y: 70,
        color: CYAN,
      },
      {
        label: 'Преподаватели',
        x: 140,
        y: 320,
        color: VIOLET,
      },
      {
        label: 'Студенты',
        x: 580,
        y: 320,
        color: AMBER,
      },
    ];

    svg.append('circle')
      .attr('cx', 360)
      .attr('cy', 195)
      .attr('r', 125)
      .attr('fill', 'none')
      .attr('stroke', MINT)
      .attr('stroke-opacity', 0.1)
      .attr('stroke-dasharray', '4 8');

    svg.selectAll('line.university-link')
      .data(nodes)
      .join('line')
      .attr('class', 'university-link')
      .attr('x1', 360)
      .attr('y1', 195)
      .attr('x2', node => node.x)
      .attr('y2', node => node.y)
      .attr('stroke', node => node.color)
      .attr('stroke-width', 2)
      .attr('stroke-opacity', 0.45)
      .attr('stroke-dasharray', '6 5');

    const groups = svg.selectAll('g.university-node')
      .data(nodes)
      .join('g')
      .attr('class', 'university-node')
      .attr('transform', node =>
        `translate(${node.x},${node.y})`,
      );

    groups.append('circle')
      .attr('r', 47)
      .attr('fill', node => node.color)
      .attr('fill-opacity', 0.07)
      .attr('stroke', node => node.color)
      .attr('stroke-opacity', 0.2);

    groups.append('circle')
      .attr('r', 19)
      .attr('fill', node => node.color)
      .attr('fill-opacity', 0.8);

    groups.append('text')
      .attr('y', 65)
      .attr('text-anchor', 'middle')
      .attr('font-size', 18)
      .text(node => node.label);

    const center = svg.append('g')
      .attr('transform', 'translate(360,195)');

    center.append('circle')
      .attr('r', 85)
      .attr('fill', MINT)
      .attr('fill-opacity', 0.05)
      .attr('stroke', MINT)
      .attr('stroke-opacity', 0.2);

    center.append('circle')
      .attr('r', 68)
      .attr('fill', '#102725')
      .attr('stroke', MINT)
      .attr('stroke-width', 1.5);

    center.append('text')
      .attr('text-anchor', 'middle')
      .attr('y', -5)
      .attr('font-size', 18)
      .attr('font-weight', 700)
      .text('Университет');

    center.append('text')
      .attr('text-anchor', 'middle')
      .attr('y', 18)
      .attr('font-size', 12)
      .attr('fill', MINT)
      .text('SOCIAL SYSTEM');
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

    this.controller?.abort();

    this.controller = null;

    this.timeline?.kill();

    this.timeline = null;

    for (const id of [
      'organization-hierarchy',
      'organization-model',
      'university-network',
    ]) {
      document.getElementById(id)?.replaceChildren();
    }
  }
}
