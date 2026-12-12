
import type { GraphicsScene } from '../types/engine';

import { PerformanceManager } from './PerformanceManager';

export class SceneManager {
  private activeScene: GraphicsScene | null = null;
  private observer: ResizeObserver | null = null;
  private generation = 0;

  constructor(
    private readonly performance: PerformanceManager,
  ) {}

  async activate(slide: HTMLElement): Promise<void> {
    this.deactivate();

    const generation = this.generation;
    const sceneType = slide.dataset.scene;

    if (sceneType !== 'pixi' && sceneType !== 'three') {
      return;
    }

    const container = slide.querySelector<HTMLElement>(
      '.graphics-panel',
    );

    if (!container) return;

    const quality = this.performance.getSettings();
    let scene: GraphicsScene | null = null;

    container.dataset.state = 'loading';

    try {
      if (sceneType === 'pixi') {
        const { PixiEngine } = await import(
          '../graphics/pixi/PixiEngine'
        );

        scene = new PixiEngine(quality);
      } else {
        const { ThreeEngine } = await import(
          '../graphics/three/ThreeEngine'
        );

        const requested = slide.dataset.threeScene;

const variant =
  requested === 'genesis' ||
  requested === 'convergence'
    ? requested
    : 'network';

scene = new ThreeEngine(
  quality,
  variant,
);
      }

      if (generation !== this.generation) {
        scene.destroy();
        return;
      }

      await scene.mount(container);

      if (generation !== this.generation) {
        scene.destroy();
        return;
      }

      this.activeScene = scene;

      container.dataset.state = 'ready';

      this.observer = new ResizeObserver(() => {
        this.activeScene?.resize();
      });

      this.observer.observe(container);

      if (!document.hidden) {
        scene.start();
      }
    } catch (error) {
      scene?.destroy();

      if (generation === this.generation) {
        container.dataset.state = 'error';
      }

      console.error(
        `[SceneManager] ${sceneType}:`,
        error,
      );
    }
  }

  pause(): void {
    this.activeScene?.stop();
  }

  resume(): void {
    this.activeScene?.start();
  }

  deactivate(): void {
    this.generation++;

    this.observer?.disconnect();
    this.observer = null;

    this.activeScene?.destroy();
    this.activeScene = null;
  }

  destroy(): void {
    this.deactivate();
  }
}
