
import * as THREE from 'three';

import type {
  GraphicsScene,
  QualitySettings,
} from '../../types/engine';

export class ThreeEngine implements GraphicsScene {
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private group: THREE.Group | null = null;
  private container: HTMLElement | null = null;

  private frameId = 0;
  private running = false;
  private lastFrame = 0;

  constructor(
    private readonly quality: QualitySettings,
  ) {}

  async mount(container: HTMLElement): Promise<void> {
    this.container = container;

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(
      45,
      width / height,
      0.1,
      100,
    );

    this.camera.position.set(0, 0, 8);

    this.renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: 'default',
    });

    this.renderer.setPixelRatio(this.quality.pixelRatio);
    this.renderer.setSize(width, height, false);
    this.renderer.setClearColor(0x060810, 0);

    container.appendChild(this.renderer.domElement);

    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.createNetwork();
    this.render();
  }

  private createNetwork(): void {
    if (!this.group) return;

    const count = this.quality.particleCount;
    const radius = 2.2;

    const positions: number[] = [];
    const colors: number[] = [];
    const points: THREE.Vector3[] = [];

    const palette = [
      new THREE.Color('#38bdf8'),
      new THREE.Color('#8b5cf6'),
      new THREE.Color('#2dd4bf'),
    ];

    const goldenAngle = Math.PI * (3 - Math.sqrt(5));

    for (let i = 0; i < count; i++) {
      const y = 1 - (i / (count - 1)) * 2;
      const ring = Math.sqrt(Math.max(0, 1 - y * y));
      const angle = goldenAngle * i;

      const point = new THREE.Vector3(
        Math.cos(angle) * ring * radius,
        y * radius,
        Math.sin(angle) * ring * radius,
      );

      points.push(point);
      positions.push(point.x, point.y, point.z);

      const color = palette[i % palette.length];
      colors.push(color.r, color.g, color.b);
    }

    const pointGeometry = new THREE.BufferGeometry();

    pointGeometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(positions, 3),
    );

    pointGeometry.setAttribute(
      'color',
      new THREE.Float32BufferAttribute(colors, 3),
    );

    const pointMaterial = new THREE.PointsMaterial({
      size: 0.055,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      sizeAttenuation: true,
    });

    this.group.add(
      new THREE.Points(pointGeometry, pointMaterial),
    );

    const lines: number[] = [];

    for (let i = 0; i < points.length; i++) {
      for (let j = i + 1; j < points.length; j++) {
        const a = points[i];
        const b = points[j];

        if (a.distanceTo(b) < 0.85) {
          lines.push(a.x, a.y, a.z, b.x, b.y, b.z);
        }
      }
    }

    const lineGeometry = new THREE.BufferGeometry();

    lineGeometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(lines, 3),
    );

    const lineMaterial = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.22,
    });

    this.group.add(
      new THREE.LineSegments(lineGeometry, lineMaterial),
    );

    this.group.rotation.x = 0.25;
  }

  private render(): void {
    if (!this.renderer || !this.scene || !this.camera) {
      return;
    }

    this.renderer.render(this.scene, this.camera);
  }

  private animate = (time: number): void => {
    if (!this.running) return;

    const interval = 1000 / this.quality.targetFPS;
    const elapsed = time - this.lastFrame;

    if (elapsed >= interval - 0.5) {
      const delta = Math.min(elapsed / 1000, 0.1);
      this.lastFrame = time - (elapsed % interval);

      if (this.group) {
        this.group.rotation.y += delta * 0.25;
      }

      this.render();
    }

    this.frameId = requestAnimationFrame(this.animate);
  };

  start(): void {
    if (this.running || this.quality.reducedMotion) return;

    this.running = true;
    this.lastFrame = performance.now();
    this.frameId = requestAnimationFrame(this.animate);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.frameId);
  }

  resize(): void {
    if (!this.container || !this.renderer || !this.camera) {
      return;
    }

    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(width, height, false);
    this.render();
  }

  destroy(): void {
    this.stop();

    this.scene?.traverse((object) => {
      if (
        object instanceof THREE.Points ||
        object instanceof THREE.LineSegments ||
        object instanceof THREE.Mesh
      ) {
        object.geometry.dispose();

        const materials = Array.isArray(object.material)
          ? object.material
          : [object.material];

        materials.forEach((material) => material.dispose());
      }
    });

    this.renderer?.dispose();
    this.renderer?.forceContextLoss();
    this.renderer?.domElement.remove();

    this.scene?.clear();

    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.group = null;
    this.container = null;
  }
}
