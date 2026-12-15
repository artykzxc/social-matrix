
import type {
  AmbientParticle,
  AmbientPointer,
  RGB,
} from './types';

export function rgba(
  color: RGB,
  alpha: number,
): string {
  return `rgba(${color.map(Math.round).join(',')},${alpha})`;
}

export function mixColor(
  a: RGB,
  b: RGB,
  amount: number,
): RGB {
  return [
    a[0] + (b[0] - a[0]) * amount,
    a[1] + (b[1] - a[1]) * amount,
    a[2] + (b[2] - a[2]) * amount,
  ];
}

export class ParticleField {
  private particles: AmbientParticle[] = [];

  private width = 1;
  private height = 1;

  initialize(
    width: number,
    height: number,
    count: number,
  ): void {
    this.width = width;
    this.height = height;

    this.particles = Array.from(
      { length: count },
      () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 13,
        vy: (Math.random() - 0.5) * 13,
        radius: 0.5 + Math.random() * 1.5,
        opacity: 0.1 + Math.random() * 0.35,
        phase: Math.random() * Math.PI * 2,
        colorMix: Math.random(),
      }),
    );
  }

  resize(width: number, height: number): void {
    const sx = width / this.width;
    const sy = height / this.height;

    for (const particle of this.particles) {
      particle.x *= sx;
      particle.y *= sy;
    }

    this.width = width;
    this.height = height;
  }

  update(delta: number, speed: number): void {
    for (const particle of this.particles) {
      particle.x += particle.vx * delta * speed;
      particle.y += particle.vy * delta * speed;

      if (particle.x < -20) {
        particle.x = this.width + 20;
      }

      if (particle.x > this.width + 20) {
        particle.x = -20;
      }

      if (particle.y < -20) {
        particle.y = this.height + 20;
      }

      if (particle.y > this.height + 20) {
        particle.y = -20;
      }
    }
  }

  render(
    context: CanvasRenderingContext2D,
    primary: RGB,
    secondary: RGB,
    elapsed: number,
    intensity: number,
    pointer: AmbientPointer,
    connections: number,
  ): void {
    context.save();

    context.translate(
      pointer.x * 12,
      pointer.y * 12,
    );

    if (connections > 0.01) {
      this.drawConnections(
        context,
        primary,
        intensity * connections,
      );
    }

    for (const particle of this.particles) {
      const pulse =
        0.75 + Math.sin(elapsed * 0.8 + particle.phase) * 0.25;

      const color = mixColor(
        primary,
        secondary,
        particle.colorMix,
      );

      const alpha =
        particle.opacity * pulse * intensity;

      const depth = Math.min(1, particle.radius / 2) * (1 - Math.min(1, connections));
      const x = particle.x + pointer.x * depth * 18;
      const y = particle.y + pointer.y * depth * 18;
      context.beginPath();

      context.arc(
        x,
        y,
        particle.radius * 3,
        0,
        Math.PI * 2,
      );

      context.fillStyle = rgba(color, alpha * 0.08);
      context.fill();

      context.beginPath();

      context.arc(
        x,
        y,
        particle.radius,
        0,
        Math.PI * 2,
      );

      context.fillStyle = rgba(color, alpha);
      context.fill();
    }

    context.restore();
  }

  private drawConnections(
    context: CanvasRenderingContext2D,
    color: RGB,
    intensity: number,
  ): void {
    const distanceLimit = 105;
    const distanceSquared = distanceLimit ** 2;

    context.lineWidth = 0.6;

    for (let i = 0; i < this.particles.length; i++) {
      const a = this.particles[i];

      let connections = 0;

      for (
        let j = i + 1;
        j < this.particles.length;
        j++
      ) {
        const b = this.particles[j];

        const dx = a.x - b.x;
        const dy = a.y - b.y;

        const distance = dx * dx + dy * dy;

        if (distance >= distanceSquared) continue;

        const strength =
          1 - Math.sqrt(distance) / distanceLimit;

        context.beginPath();
        context.moveTo(a.x, a.y);
        context.lineTo(b.x, b.y);

        context.strokeStyle = rgba(
          color,
          strength * intensity * 0.15,
        );

        context.stroke();

        connections++;

        if (connections >= 3) break;
      }
    }
  }

  destroy(): void {
    this.particles = [];
  }
}
