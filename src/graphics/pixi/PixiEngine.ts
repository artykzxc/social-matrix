
import {
  Application,
  Graphics,
} from 'pixi.js';

import type {
  GraphicsScene,
  QualitySettings,
} from '../../types/engine';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: number;
}

export class PixiEngine implements GraphicsScene {
  private app: Application | null = null;
  private graphics: Graphics | null = null;
  private container: HTMLElement | null = null;
  private particles: Particle[] = [];

  constructor(
    private readonly quality: QualitySettings,
  ) {}

  async mount(container: HTMLElement): Promise<void> {
    this.container = container;

    const app = new Application();

    await app.init({
      width: Math.max(container.clientWidth, 1),
      height: Math.max(container.clientHeight, 1),
      backgroundAlpha: 0,
      antialias: true,
      autoDensity: true,
      resolution: this.quality.pixelRatio,
      preference: 'webgl',
      autoStart: false,
    });

    this.app = app;

    app.ticker.maxFPS = this.quality.targetFPS;

    container.appendChild(app.canvas);

    this.graphics = new Graphics();
    app.stage.addChild(this.graphics);

    this.createParticles();

    app.ticker.add((ticker) => {
      this.update(Math.min(ticker.deltaTime, 2));
    });

    this.update(0);
  }

  private createParticles(): void {
    if (!this.app) return;

    const colors = [
      0x38bdf8,
      0x8b5cf6,
      0x2dd4bf,
    ];

    this.particles = Array.from(
      { length: this.quality.particleCount },
      (_, index) => ({
        x: Math.random() * this.app!.screen.width,
        y: Math.random() * this.app!.screen.height,
        vx: (Math.random() - 0.5) * 0.8,
        vy: (Math.random() - 0.5) * 0.8,
        radius: 1.5 + Math.random() * 2.5,
        color: colors[index % colors.length],
      }),
    );
  }

  private update(delta: number): void {
    if (!this.app || !this.graphics) return;

    const graphics = this.graphics;
    const width = this.app.screen.width;
    const height = this.app.screen.height;
    const connectionDistance = 95;

    graphics.clear();

    for (const particle of this.particles) {
      particle.x += particle.vx * delta;
      particle.y += particle.vy * delta;

      if (particle.x < 0 || particle.x > width) {
        particle.vx *= -1;
        particle.x = Math.max(0, Math.min(width, particle.x));
      }

      if (particle.y < 0 || particle.y > height) {
        particle.vy *= -1;
        particle.y = Math.max(0, Math.min(height, particle.y));
      }
    }

    for (let i = 0; i < this.particles.length; i++) {
      const a = this.particles[i];

      for (let j = i + 1; j < this.particles.length; j++) {
        const b = this.particles[j];

        const distance = Math.hypot(
          a.x - b.x,
          a.y - b.y,
        );

        if (distance >= connectionDistance) continue;

        graphics
          .moveTo(a.x, a.y)
          .lineTo(b.x, b.y)
          .stroke({
            color: a.color,
            width: 1,
            alpha: (1 - distance / connectionDistance) * 0.3,
          });
      }
    }

    for (const particle of this.particles) {
      graphics
        .circle(
          particle.x,
          particle.y,
          particle.radius * 3,
        )
        .fill({
          color: particle.color,
          alpha: 0.05,
        });

      graphics
        .circle(
          particle.x,
          particle.y,
          particle.radius,
        )
        .fill({
          color: particle.color,
          alpha: 0.9,
        });
    }
  }

  start(): void {
    if (!this.quality.reducedMotion) {
      this.app?.start();
    }
  }

  stop(): void {
    this.app?.stop();
  }

  resize(): void {
    if (!this.app || !this.container) return;

    this.app.renderer.resize(
      Math.max(this.container.clientWidth, 1),
      Math.max(this.container.clientHeight, 1),
    );

    this.update(0);
  }

  destroy(): void {
    this.stop();

    this.app?.destroy(
      { removeView: true },
      { children: true },
    );

    this.app = null;
    this.graphics = null;
    this.container = null;
    this.particles = [];
  }
}
