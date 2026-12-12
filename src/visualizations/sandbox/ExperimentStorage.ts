
import type { Experiment } from './types';

import { ResearchAnalytics } from './ResearchAnalytics';

export class ExperimentStorage {
  private static readonly KEY =
    'social-matrix-sandbox-v1';

  static save(experiment: Experiment): void {
    localStorage.setItem(
      this.KEY,
      JSON.stringify(experiment),
    );
  }

  static load(): Experiment | null {
    try {
      const raw = localStorage.getItem(this.KEY);

      if (!raw) return null;

      const data = JSON.parse(raw) as Experiment;

      if (
        data.version !== 1 ||
        !Array.isArray(data.network?.nodes) ||
        !Array.isArray(data.network?.edges) ||
        !Array.isArray(data.simulation?.reached) ||
        !Array.isArray(data.simulation?.history)
      ) {
        return null;
      }

      return data;
    } catch {
      return null;
    }
  }

  private static download(
    name: string,
    content: string,
    type: string,
  ): void {
    const blob = new Blob([content], { type });

    const url = URL.createObjectURL(blob);

    const anchor = document.createElement('a');

    anchor.href = url;
    anchor.download = name;

    document.body.append(anchor);

    anchor.click();
    anchor.remove();

    window.setTimeout(
      () => URL.revokeObjectURL(url),
      1000,
    );
  }

  static exportJSON(experiment: Experiment): void {
    this.download(
      'social-matrix-experiment.json',
      JSON.stringify(experiment, null, 2),
      'application/json',
    );
  }

  static exportCSV(experiment: Experiment): void {
    const metrics = ResearchAnalytics.calculate(
      experiment.network,
    );

    const rows = [
      'participant,community,degree,informed',
    ];

    const reached = new Set(
      experiment.simulation.reached,
    );

    experiment.network.nodes.forEach((node, index) => {
      rows.push([
        node.id + 1,
        node.group + 1,
        metrics.degrees[index],
        reached.has(node.id) ? 1 : 0,
      ].join(','));
    });

    this.download(
      'social-matrix-participants.csv',
      rows.join('\n'),
      'text/csv;charset=utf-8',
    );
  }
}
