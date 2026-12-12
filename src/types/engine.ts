
export type QualityProfile = 'cinematic';

export interface QualitySettings {
  pixelRatio: number;
  particleCount: number;
  targetFPS: number;
  reducedMotion: boolean;
}

export interface GraphicsScene {
  mount(container: HTMLElement): Promise<void>;

  start(): void;

  stop(): void;

  resize(): void;

  destroy(): void;
}

