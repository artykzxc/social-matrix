
import {
  AMBIENT_THEMES,
  resolveAmbientTheme,
} from './AmbientThemes';

import {
  ParticleField,
  rgba,
  mixColor,
} from './ParticleField';

import type {
  AmbientThemeName,
  AmbientGeometry,
  AmbientPointer,
  RGB,
} from './types';

const TAU = Math.PI * 2;

const GEOMETRIES: AmbientGeometry[] = [
  'orbits',
  'organic',
  'network',
  'structure',
  'waves',
  'spiral',
];

export class AmbientEngine {
  private canvas: HTMLCanvasElement | null = null;

  private context: CanvasRenderingContext2D | null = null;

  private controller: AbortController | null = null;

  private readonly particles = new ParticleField();

  private readonly motionQuery = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  );

  private width = 1;
  private height = 1;
  private pixelRatio = 1;

  private frame = 0;
  private lastFrame = 0;
  private elapsed = 0;
  private running = false;

  private theme: AmbientThemeName = 'genesis';

  private primary: RGB = [56, 189, 248];
  private secondary: RGB = [99, 102, 241];

  private intensity = 0.85;
  private speed = 0.65;

  private geometryWeights = [1, 0, 0, 0, 0, 0];

  private pointer: AmbientPointer = { x: 0, y: 0 };

  private targetPointer: AmbientPointer = { x: 0, y: 0 };

  initialize(): void {
    this.destroy();

    const background =
      document.querySelector<HTMLElement>(
        '.ambient-background',
      );

    if (!background) return;

    const canvas = document.createElement('canvas');

    canvas.className = 'ambient-canvas';
    canvas.setAttribute('aria-hidden', 'true');

    const context = canvas.getContext('2d', {
      alpha: true,
    });

    if (!context) return;

    background.append(canvas);

    this.canvas = canvas;
    this.context = context;
    this.controller = new AbortController();

    this.elapsed = 0;
    this.pointer = { x: 0, y: 0 };
    this.targetPointer = { x: 0, y: 0 };

    const signal = this.controller.signal;

    window.addEventListener(
      'resize',
      this.handleResize,
      { signal },
    );

    window.addEventListener(
      'pointermove',
      this.handlePointer,
      { signal, passive: true },
    );

    window.addEventListener(
      'blur',
      this.resetPointer,
      { signal },
    );

    this.motionQuery.addEventListener(
      'change',
      this.handleMotionPreference,
      { signal },
    );

    this.resize();

    const count = Math.max(
      36,
      Math.min(
        100,
        Math.round(this.width * this.height / 22000),
      ),
    );

    this.particles.initialize(
      this.width,
      this.height,
      count,
    );

    this.applyThemeImmediately();
    this.render();
  }

  setSlide(slide: HTMLElement): void {
    this.theme = resolveAmbientTheme(slide);

    if (this.motionQuery.matches || !this.running) {
      this.applyThemeImmediately();
      this.render();
    }
  }

  private applyThemeImmediately(): void {
    const theme = AMBIENT_THEMES[this.theme];

    this.primary = [...theme.primary];
    this.secondary = [...theme.secondary];

    this.intensity = theme.intensity;
    this.speed = theme.speed;

    this.geometryWeights = GEOMETRIES.map(
      geometry => geometry === theme.geometry ? 1 : 0,
    );
  }

  private handleResize = (): void => {
    this.resize();
    this.render();
  };

  private handlePointer = (event: PointerEvent): void => {
    if (this.motionQuery.matches) return;

    this.targetPointer.x =
      event.clientX / Math.max(1, window.innerWidth) * 2 - 1;

    this.targetPointer.y =
      event.clientY / Math.max(1, window.innerHeight) * 2 - 1;
  };

  private resetPointer = (): void => {
    this.targetPointer = { x: 0, y: 0 };
  };

  private handleMotionPreference = (): void => {
    this.resetPointer();

    if (this.motionQuery.matches) {
      this.pause();

      this.pointer = { x: 0, y: 0 };

      this.applyThemeImmediately();
      this.render();
    } else if (!document.hidden) {
      this.resume();
    }
  };

  private resize(): void {
    if (!this.canvas || !this.context) return;

    this.width = Math.max(
      1,
      this.canvas.parentElement?.clientWidth ||
      window.innerWidth,
    );

    this.height = Math.max(
      1,
      this.canvas.parentElement?.clientHeight ||
      window.innerHeight,
    );

    this.pixelRatio = Math.min(
      window.devicePixelRatio || 1,
      Math.min(1.5, Math.sqrt(2400000 / (this.width * this.height))),
    );

    this.canvas.width =
      Math.round(this.width * this.pixelRatio);

    this.canvas.height =
      Math.round(this.height * this.pixelRatio);

    this.context.setTransform(
      this.pixelRatio,
      0,
      0,
      this.pixelRatio,
      0,
      0,
    );

    this.particles.resize(
      this.width,
      this.height,
    );
  }

  private update(delta: number): void {
    const theme = AMBIENT_THEMES[this.theme];

    const blend = 1 - Math.exp(-delta * 2.2);

    this.primary = mixColor(
      this.primary,
      theme.primary,
      blend,
    );

    this.secondary = mixColor(
      this.secondary,
      theme.secondary,
      blend,
    );

    this.intensity +=
      (theme.intensity - this.intensity) * blend;

    this.speed +=
      (theme.speed - this.speed) * blend;

    this.geometryWeights = this.geometryWeights.map(
      (weight, index) => {
        const target =
          GEOMETRIES[index] === theme.geometry ? 1 : 0;

        return weight + (target - weight) * blend;
      },
    );

    const pointerBlend = 1 - Math.exp(-delta * 3);

    this.pointer.x +=
      (this.targetPointer.x - this.pointer.x) *
      pointerBlend;

    this.pointer.y +=
      (this.targetPointer.y - this.pointer.y) *
      pointerBlend;

    this.particles.update(delta, this.speed);
  }

  private drawLight(
    x: number,
    y: number,
    radius: number,
    color: RGB,
    alpha: number,
  ): void {
    const context = this.context;

    if (!context) return;

    const gradient = context.createRadialGradient(
      x, y, 0,
      x, y, radius,
    );

    gradient.addColorStop(0, rgba(color, alpha));
    gradient.addColorStop(0.45, rgba(color, alpha * 0.4));
    gradient.addColorStop(1, rgba(color, 0));

    context.fillStyle = gradient;

    context.fillRect(
      x - radius,
      y - radius,
      radius * 2,
      radius * 2,
    );
  }

  private drawLighting(): void {
    const size = Math.max(this.width, this.height);

    const breathing =
      0.85 + Math.sin(this.elapsed * 0.45) * 0.15;

    this.drawLight(
      this.width * 0.12 + this.pointer.x * 45 + Math.sin(this.elapsed * 0.16) * this.width * 0.045,
      this.height * 0.15 + this.pointer.y * 30,
      size * 0.65,
      this.primary,
      0.18 * this.intensity * breathing,
    );

    this.drawLight(
      this.width * 0.88 - this.pointer.x * 40,
      this.height * 0.75 - this.pointer.y * 30 + Math.cos(this.elapsed * 0.19) * this.height * 0.05,
      size * 0.62,
      this.secondary,
      0.20 * this.intensity * breathing,
    );
  }

  // Decorative edge currents: never encode scientific data.
  private drawCurrents(): void {
    const ctx = this.context;
    if (!ctx) return;
    const w = this.width, h = this.height;
    const t = this.elapsed * this.speed;
    ctx.save();
    for (let side = 0; side < 2; side++) {
      const color = side === 0 ? this.primary : this.secondary;
      const edge = side === 0 ? 0 : h;
      const sign = side === 0 ? 1 : -1;
      for (let layer = 0; layer < 4; layer++) {
        ctx.beginPath();
        for (let i = 0; i <= 48; i++) {
          const u = i / 48;
          const envelope = Math.sin(Math.PI * u);
          const y = edge + sign * h * (0.035 + layer * 0.022 +
            envelope * (0.045 + 0.035 * Math.sin(u * 8 + t * 0.5 + layer * 0.7)));
          const x = u * w;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = rgba(color, this.intensity * (0.12 - layer * 0.018));
        ctx.lineWidth = layer === 0 ? 1.6 : 0.8;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private drawGeometry(
    geometry: AmbientGeometry,
    weight: number,
  ): void {
    const context = this.context;

    if (!context || weight < 0.005) return;

    const radius =
      Math.min(this.width, this.height) * 0.43;

    const time = this.elapsed * this.speed;

    const alpha =
      weight * this.intensity * 0.16;

    context.save();

    context.translate(
      this.width * 0.82 + this.pointer.x * 20,
      this.height * 0.55 + this.pointer.y * 20,
    );

    context.strokeStyle = rgba(this.primary, alpha);
    context.lineWidth = 0.8;

    switch (geometry) {
      case 'orbits': {
        context.rotate(time * 0.025);

        for (let i = 0; i < 6; i++) {
          context.beginPath();

          context.ellipse(
            0,
            0,
            radius * (0.35 + i * 0.18),
            radius * (0.15 + i * 0.10),
            i * 0.36,
            0,
            TAU,
          );

          context.stroke();
        }

        break;
      }

      case 'organic': {
        for (let i = 0; i < 5; i++) {
          const angle = i / 5 * TAU + time * 0.04;

          const x = Math.cos(angle) * radius * 0.4;
          const y = Math.sin(angle) * radius * 0.4;

          context.beginPath();

          context.arc(
            x,
            y,
            radius * (
              0.35 + Math.sin(time * 0.4 + i) * 0.04
            ),
            0,
            TAU,
          );

          context.stroke();
        }

        break;
      }

      case 'network': {
        const nodes = Array.from(
          { length: 14 },
          (_, i) => {
            const angle = i / 14 * TAU + time * 0.025;

            const r = radius * (i % 2 ? 0.6 : 1);

            return {
              x: Math.cos(angle) * r,
              y: Math.sin(angle) * r,
            };
          },
        );

        for (let i = 0; i < nodes.length; i++) {
          for (const offset of [1, 3]) {
            const a = nodes[i];
            const b = nodes[(i + offset) % nodes.length];

            context.beginPath();
            context.moveTo(a.x, a.y);
            context.lineTo(b.x, b.y);
            context.stroke();
          }
        }

        context.fillStyle = rgba(
          this.secondary,
          alpha * 2,
        );

        for (const node of nodes) {
          context.beginPath();
          context.arc(node.x, node.y, 2.5, 0, TAU);
          context.fill();
        }

        break;
      }

      case 'structure': {
        context.rotate(
          Math.PI / 4 + Math.sin(time * 0.1) * 0.06,
        );

        for (let i = 1; i <= 6; i++) {
          const size = radius * i * 0.28;

          context.strokeRect(
            -size / 2,
            -size / 2,
            size,
            size,
          );
        }

        break;
      }

      case 'waves': {
        for (let i = 0; i < 6; i++) {
          context.beginPath();

          for (let j = 0; j <= 80; j++) {
            const x = (j / 80 * 2 - 1) * radius;

            const y =
              Math.sin(j * 0.09 + time * 0.35 + i * 0.45) *
              radius * 0.18 +
              (i - 2.5) * radius * 0.15;

            if (j === 0) {
              context.moveTo(x, y);
            } else {
              context.lineTo(x, y);
            }
          }

          context.stroke();
        }

        break;
      }

      case 'spiral': {
        for (let arm = 0; arm < 3; arm++) {
          context.beginPath();

          for (let i = 0; i <= 110; i++) {
            const progress = i / 110;

            const angle =
              progress * TAU * 1.8 +
              arm / 3 * TAU +
              time * 0.08;

            const r = radius * progress;

            const x = Math.cos(angle) * r;
            const y = Math.sin(angle) * r;

            if (i === 0) {
              context.moveTo(x, y);
            } else {
              context.lineTo(x, y);
            }
          }

          context.stroke();
        }

        break;
      }
    }

    context.restore();
  }

  private render(): void {
    const context = this.context;

    if (!context) return;

    context.clearRect(
      0,
      0,
      this.width,
      this.height,
    );

    this.drawLighting();
    this.drawCurrents();

    GEOMETRIES.forEach((geometry, index) => {
      this.drawGeometry(
        geometry,
        this.geometryWeights[index],
      );
    });

    this.particles.render(
      context,
      this.primary,
      this.secondary,
      this.elapsed,
      this.intensity,
      this.pointer,
      this.geometryWeights[2],
    );
  }

  private animate = (now: number): void => {
    if (!this.running) return;

    this.frame = requestAnimationFrame(this.animate);

    if (now - this.lastFrame < 1000 / 30) return;

    const delta = Math.min(
      (now - this.lastFrame) / 1000,
      0.1,
    );

    this.lastFrame = now;
    this.elapsed += delta;

    this.update(delta);
    this.render();
  };

  resume(): void {
    if (
      this.running ||
      !this.context ||
      document.hidden ||
      this.motionQuery.matches
    ) {
      return;
    }

    this.running = true;
    this.lastFrame = performance.now();

    this.frame = requestAnimationFrame(this.animate);
  }

  pause(): void {
    this.running = false;

    cancelAnimationFrame(this.frame);

    this.frame = 0;
  }

  destroy(): void {
    this.pause();

    this.controller?.abort();
    this.controller = null;

    this.particles.destroy();

    this.canvas?.remove();

    this.canvas = null;
    this.context = null;
  }
}
