
import type { SimulationNodeDatum } from 'd3';

export interface SandboxNode extends SimulationNodeDatum {
  id: number;
  group: number;
}

export interface SandboxEdge {
  source: number;
  target: number;
}

export interface NetworkConfig {
  count: number;
  groups: number;
  cohesion: number;
  bridges: number;
  seed: number;
}

export interface SandboxNetwork {
  config: NetworkConfig;
  nodes: SandboxNode[];
  edges: SandboxEdge[];
}

export interface SimulationState {
  source: number;
  round: number;
  reached: number[];
  history: number[];
  randomState: number;
}

export interface Experiment {
  version: 1;
  network: SandboxNetwork;
  simulation: SimulationState;
  probability: number;
}

export const COLORS = [
  '#38bdf8',
  '#a78bfa',
  '#2dd4bf',
  '#fbbf24',
  '#f472b6',
];

export const DEFAULT_CONFIG: NetworkConfig = {
  count: 36,
  groups: 3,
  cohesion: 30,
  bridges: 5,
  seed: 2026,
};
