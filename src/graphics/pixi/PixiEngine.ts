
import {
  Application,
  Graphics,
} from 'pixi.js';

import type {
  GraphicsScene,
  QualitySettings,
} from '../../types/engine';

// ============================================================================
// SOCIAL MATRIX
// LIVING SOCIAL SYSTEMS — PIXIJS ENGINE
// ============================================================================

interface Community {
  id: number;
  x: number;
  y: number;
  radius: number;
  color: number;
  phase: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: number;
  community: number;
  orbit: number;
  angle: number;
  speed: number;
  phase: number;
}

interface SocialBridge {
  source: number;
  target: number;
  progress: number;
  speed: number;
}

interface PointerState {
  x: number;
  y: number;
  active: boolean;
}

const PALETTE = [
  0x38bdf8,
  0x8b5cf6,
  0x2dd4bf,
];

const TAU = Math.PI * 2;

export class PixiEngine implements GraphicsScene {

  private app: Application | null = null;

  private graphics: Graphics | null = null;

  private container: HTMLElement | null = null;

  private events: AbortController | null = null;

  private particles: Particle[] = [];

  private communities: Community[] = [];

  private bridges: SocialBridge[] = [];

  private elapsed = 0;

  private pointer: PointerState = {
    x: 0,
    y: 0,
    active: false,
  };

  private readonly spatialGrid =
    new Map<string, number[]>();

  constructor(
    private readonly quality: QualitySettings,
  ) {}

  // ==========================================================================
  // INITIALIZATION
  // ==========================================================================

  async mount(container: HTMLElement): Promise<void> {

    this.container = container;

    const app = new Application();

    await app.init({

      width: Math.max(
        container.clientWidth,
        1,
      ),

      height: Math.max(
        container.clientHeight,
        1,
      ),

      backgroundAlpha: 0,

      antialias: true,

      autoDensity: true,

      resolution: this.quality.pixelRatio,

      preference: 'webgl',

      autoStart: false,
    });

    this.app = app;

    this.elapsed = 0;

    app.ticker.maxFPS =
      this.quality.targetFPS;

    app.canvas.style.display = 'block';

    app.canvas.setAttribute(
      'aria-hidden',
      'true',
    );

    container.appendChild(app.canvas);

    this.graphics = new Graphics();

    app.stage.addChild(this.graphics);

    this.createCommunities();

    this.createParticles();

    this.createBridges();

    this.bindPointer();

    app.ticker.add(ticker => {

      this.update(
        Math.min(ticker.deltaTime, 2),
      );
    });

    this.update(0);

    app.render();
  }

  // ==========================================================================
  // COMMUNITY GENERATION
  // ==========================================================================

  private createCommunities(): void {

    this.communities = PALETTE.map(
      (color, id) => ({

        id,

        x: 0,

        y: 0,

        radius: 0,

        color,

        phase: id * TAU / 3,
      }),
    );

    this.updateCommunities();
  }

  private updateCommunities(): void {

    if (!this.app) return;

    const width = this.app.screen.width;

    const height = this.app.screen.height;

    const size = Math.min(width, height);

    const centerX = width / 2;

    const centerY = height / 2;

    const orbitX = width * 0.26;

    const orbitY = height * 0.23;

    for (const community of this.communities) {

      const angle =
        community.phase -
        Math.PI / 2 +
        this.elapsed * 0.055;

      community.x =
        centerX +
        Math.cos(angle) * orbitX;

      community.y =
        centerY +
        Math.sin(angle) * orbitY;

      community.radius =
        size * (
          0.175 +
          Math.sin(
            this.elapsed * 0.6 +
            community.phase,
          ) * 0.012
        );
    }
  }

  // ==========================================================================
  // PARTICLE GENERATION
  // ==========================================================================

  private createParticles(): void {

    const count = Math.max(
      3,
      this.quality.particleCount,
    );

    this.particles = Array.from(

      { length: count },

      (_, index) => {

        const community =
          this.communities[
            index % this.communities.length
          ];

        const angle =
          Math.random() * TAU;

        const orbit =
          0.15 +
          Math.sqrt(Math.random()) * 0.8;

        const distance =
          community.radius * orbit;

        return {

          x:
            community.x +
            Math.cos(angle) * distance,

          y:
            community.y +
            Math.sin(angle) * distance,

          vx: 0,

          vy: 0,

          radius:
            1.3 + Math.random() * 1.9,

          color: community.color,

          community: community.id,

          orbit,

          angle,

          speed:
            0.12 + Math.random() * 0.35,

          phase:
            Math.random() * TAU,
        };
      },
    );
  }

  // ==========================================================================
  // INTER-COMMUNITY CONNECTIONS
  // ==========================================================================

  private createBridges(): void {

    this.bridges = [];

    const members = this.communities.map(

      community => this.particles

        .map((particle, index) => ({
          particle,
          index,
        }))

        .filter(item =>
          item.particle.community === community.id,
        )

        .map(item => item.index),
    );

    for (let group = 0; group < 3; group++) {

      const next = (group + 1) % 3;

      for (let i = 0; i < 6; i++) {

        const sourceGroup = members[group];

        const targetGroup = members[next];

        const source = sourceGroup[
          Math.floor(
            Math.random() * sourceGroup.length,
          )
        ];

        const target = targetGroup[
          Math.floor(
            Math.random() * targetGroup.length,
          )
        ];

        this.bridges.push({

          source,

          target,

          progress: Math.random(),

          speed:
            0.15 + Math.random() * 0.35,
        });
      }
    }
  }

  // ==========================================================================
  // POINTER INTERACTION
  // ==========================================================================

  private bindPointer(): void {

    if (!this.app) return;

    this.events?.abort();

    this.events = new AbortController();

    const signal = this.events.signal;

    const canvas = this.app.canvas;

    canvas.addEventListener(

      'pointermove',

      event => {

        if (!this.app) return;

        const rect =
          canvas.getBoundingClientRect();

        this.pointer.x =
          (event.clientX - rect.left) *
          this.app.screen.width /
          Math.max(rect.width, 1);

        this.pointer.y =
          (event.clientY - rect.top) *
          this.app.screen.height /
          Math.max(rect.height, 1);

        this.pointer.active = true;
      },

      { signal },
    );

    canvas.addEventListener(

      'pointerleave',

      () => {
        this.pointer.active = false;
      },

      { signal },
    );
  }

  // ==========================================================================
  // SOCIAL GRAVITY
  // ==========================================================================

  private updateParticles(delta: number): void {

    if (!this.app || delta === 0) return;

    const width = this.app.screen.width;

    const height = this.app.screen.height;

    for (const particle of this.particles) {

      const community =
        this.communities[particle.community];

      particle.angle +=
        particle.speed * delta / 60;

      const distance =
        community.radius * particle.orbit;

      const wave =
        Math.sin(
          this.elapsed * 0.9 +
          particle.phase,
        ) * 5;

      const targetX =
        community.x +
        Math.cos(particle.angle) *
        (distance + wave);

      const targetY =
        community.y +
        Math.sin(particle.angle) *
        (distance + wave);

      // Attraction toward the community

      particle.vx +=
        (targetX - particle.x) *
        0.012 * delta;

      particle.vy +=
        (targetY - particle.y) *
        0.012 * delta;

      // Interactive cursor field

      if (this.pointer.active) {

        const dx =
          particle.x - this.pointer.x;

        const dy =
          particle.y - this.pointer.y;

        const distance =
          Math.hypot(dx, dy);

        const interactionRadius = 95;

        if (
          distance < interactionRadius &&
          distance > 0.001
        ) {

          const force =
            (1 - distance / interactionRadius) *
            0.85;

          particle.vx +=
            dx / distance * force * delta;

          particle.vy +=
            dy / distance * force * delta;
        }
      }

      // Motion damping

      const damping =
        Math.pow(0.91, delta);

      particle.vx *= damping;

      particle.vy *= damping;

      particle.x +=
        particle.vx * delta;

      particle.y +=
        particle.vy * delta;

      // Keep participants inside the viewport

      particle.x = Math.max(
        0,
        Math.min(width, particle.x),
      );

      particle.y = Math.max(
        0,
        Math.min(height, particle.y),
      );
    }
  }

  // ==========================================================================
  // SPATIAL GRID
  // ==========================================================================

  private rebuildSpatialGrid(
    cellSize: number,
  ): void {

    this.spatialGrid.clear();

    this.particles.forEach(
      (particle, index) => {

        const x =
          Math.floor(particle.x / cellSize);

        const y =
          Math.floor(particle.y / cellSize);

        const key = `${x}:${y}`;

        let cell = this.spatialGrid.get(key);

        if (!cell) {

          cell = [];

          this.spatialGrid.set(key, cell);
        }

        cell.push(index);
      },
    );
  }

  // ==========================================================================
  // COMMUNITY ATMOSPHERE
  // ==========================================================================

  private drawCommunities(): void {

    const graphics = this.graphics;

    if (!graphics) return;

    for (const community of this.communities) {

      const { x, y, radius, color } =
        community;

      // Atmospheric glow

      for (let layer = 4; layer >= 1; layer--) {

        graphics

          .circle(
            x,
            y,
            radius * (0.7 + layer * 0.2),
          )

          .fill({
            color,
            alpha: 0.012,
          });
      }

      // Community boundary

      graphics

        .circle(x, y, radius * 1.12)

        .stroke({
          color,
          width: 1,
          alpha: 0.18,
        });

      graphics

        .circle(x, y, radius * 1.28)

        .stroke({
          color,
          width: 0.7,
          alpha: 0.055,
        });

      // Central community hub

      graphics

        .circle(x, y, 16)

        .fill({
          color,
          alpha: 0.035,
        });

      graphics

        .circle(x, y, 7)

        .stroke({
          color,
          width: 1,
          alpha: 0.55,
        });

      graphics

        .circle(x, y, 3)

        .fill({
          color,
          alpha: 0.85,
        });
    }
  }

  // ==========================================================================
  // INTERNAL SOCIAL CONNECTIONS
  // ==========================================================================

  private drawConnections(): void {

    const graphics = this.graphics;

    if (!graphics || !this.app) return;

    const connectionDistance = Math.max(

      24,

      Math.min(
        this.app.screen.width,
        this.app.screen.height,
      ) * 0.12,
    );

    const distanceSquared =
      connectionDistance *
      connectionDistance;

    this.rebuildSpatialGrid(
      connectionDistance,
    );

    for (
      let i = 0;
      i < this.particles.length;
      i++
    ) {

      const a = this.particles[i];

      const cellX =
        Math.floor(a.x / connectionDistance);

      const cellY =
        Math.floor(a.y / connectionDistance);

      let connections = 0;

      for (
        let offsetX = -1;
        offsetX <= 1;
        offsetX++
      ) {

        for (
          let offsetY = -1;
          offsetY <= 1;
          offsetY++
        ) {

          const key =
            `${cellX + offsetX}:${cellY + offsetY}`;

          const cell =
            this.spatialGrid.get(key);

          if (!cell) continue;

          for (const j of cell) {

            if (
              j <= i ||
              connections >= 7
            ) continue;

            const b = this.particles[j];

            if (
              a.community !== b.community
            ) continue;

            const dx = a.x - b.x;

            const dy = a.y - b.y;

            const squared =
              dx * dx + dy * dy;

            if (
              squared >= distanceSquared
            ) continue;

            const distance =
              Math.sqrt(squared);

            const strength =
              1 - distance / connectionDistance;

            const pulse =
              0.8 +
              Math.sin(
                this.elapsed * 1.5 +
                a.phase +
                b.phase,
              ) * 0.2;

            graphics

              .moveTo(a.x, a.y)

              .lineTo(b.x, b.y)

              .stroke({

                color: a.color,

                width: 0.8,

                alpha:
                  strength * pulse * 0.32,
              });

            connections++;
          }
        }
      }
    }
  }

  // ==========================================================================
  // SOCIAL BRIDGES AND INFORMATION FLOW
  // ==========================================================================

  private drawBridges(delta: number): void {

    const graphics = this.graphics;

    if (!graphics) return;

    for (const bridge of this.bridges) {

      const source =
        this.particles[bridge.source];

      const target =
        this.particles[bridge.target];

      if (!source || !target) continue;

      bridge.progress = (

        bridge.progress +

        bridge.speed * delta / 60

      ) % 1;

      const controlX =
        (source.x + target.x) / 2;

      const controlY =
        (source.y + target.y) / 2 - 24;

      // Curved inter-community connection

      graphics

        .moveTo(source.x, source.y)

        .quadraticCurveTo(

          controlX,

          controlY,

          target.x,

          target.y,
        )

        .stroke({

          color: 0xfbbf24,

          width: 0.8,

          alpha: 0.12,
        });

      // Quadratic Bezier interpolation

      const t = bridge.progress;

      const inverse = 1 - t;

      const x =

        inverse * inverse * source.x +

        2 * inverse * t * controlX +

        t * t * target.x;

      const y =

        inverse * inverse * source.y +

        2 * inverse * t * controlY +

        t * t * target.y;

      // Information pulse glow

      graphics

        .circle(x, y, 7)

        .fill({
          color: 0xfbbf24,
          alpha: 0.045,
        });

      graphics

        .circle(x, y, 4)

        .fill({
          color: 0xfbbf24,
          alpha: 0.16,
        });

      graphics

        .circle(x, y, 1.8)

        .fill({
          color: 0xfef3c7,
          alpha: 0.95,
        });
    }
  }

  // ==========================================================================
  // NEON PARTICLE RENDERING
  // ==========================================================================

  private drawParticles(): void {

    const graphics = this.graphics;

    if (!graphics) return;

    for (const particle of this.particles) {

      const pulse =

        0.85 +

        Math.sin(

          this.elapsed * 1.7 +

          particle.phase,

        ) * 0.15;

      const radius =
        particle.radius * pulse;

      // Outer glow

      graphics

        .circle(
          particle.x,
          particle.y,
          radius * 4,
        )

        .fill({
          color: particle.color,
          alpha: 0.025,
        });

      // Inner glow

      graphics

        .circle(
          particle.x,
          particle.y,
          radius * 2.1,
        )

        .fill({
          color: particle.color,
          alpha: 0.11,
        });

      // Main particle

      graphics

        .circle(
          particle.x,
          particle.y,
          radius,
        )

        .fill({
          color: particle.color,
          alpha: 0.9,
        });

      // Luminous center

      graphics

        .circle(
          particle.x,
          particle.y,
          radius * 0.35,
        )

        .fill({
          color: 0xffffff,
          alpha: 0.65,
        });
    }
  }

  // ==========================================================================
  // CURSOR FIELD
  // ==========================================================================

  private drawPointer(): void {

    if (
      !this.graphics ||
      !this.pointer.active
    ) return;

    const { x, y } = this.pointer;

    this.graphics

      .circle(x, y, 95)

      .stroke({
        color: 0x38bdf8,
        width: 1,
        alpha: 0.12,
      });

    this.graphics

      .circle(x, y, 25)

      .stroke({
        color: 0x38bdf8,
        width: 0.8,
        alpha: 0.2,
      });

    this.graphics

      .circle(x, y, 3)

      .fill({
        color: 0x38bdf8,
        alpha: 0.7,
      });
  }

  // ==========================================================================
  // MAIN RENDER LOOP
  // ==========================================================================

  private update(delta: number): void {

    if (
      !this.app ||
      !this.graphics
    ) return;

    this.elapsed += delta / 60;

    this.updateCommunities();

    this.updateParticles(delta);

    this.graphics.clear();

    this.drawCommunities();

    this.drawConnections();

    this.drawBridges(delta);

    this.drawParticles();

    this.drawPointer();
  }

  // ==========================================================================
  // LIFECYCLE
  // ==========================================================================

  start(): void {

    if (!this.quality.reducedMotion) {

      this.app?.start();
    }
  }

  stop(): void {

    this.app?.stop();

    this.pointer.active = false;
  }

  resize(): void {

    if (
      !this.app ||
      !this.container
    ) return;

    const oldWidth =
      this.app.screen.width;

    const oldHeight =
      this.app.screen.height;

    const width = Math.max(
      this.container.clientWidth,
      1,
    );

    const height = Math.max(
      this.container.clientHeight,
      1,
    );

    this.app.renderer.resize(
      width,
      height,
    );

    const scaleX =
      width / Math.max(oldWidth, 1);

    const scaleY =
      height / Math.max(oldHeight, 1);

    for (const particle of this.particles) {

      particle.x *= scaleX;

      particle.y *= scaleY;

      particle.vx = 0;

      particle.vy = 0;
    }

    this.pointer.active = false;

    this.update(0);

    this.app.render();
  }

  destroy(): void {

    this.stop();

    this.events?.abort();

    this.events = null;

    this.app?.destroy(

      { removeView: true },

      { children: true },
    );

    this.app = null;

    this.graphics = null;

    this.container = null;

    this.particles = [];

    this.communities = [];

    this.bridges = [];

    this.spatialGrid.clear();

    this.elapsed = 0;
  }
}
