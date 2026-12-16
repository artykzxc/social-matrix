import * as THREE from 'three';

import type {
  GraphicsScene,
  QualitySettings,
} from '../../types/engine';

import type {
  ThreeComposition,
  ThreeSceneVariant,
} from './scenes/types';

import { createThreeComposition }
  from './scenes/SceneFactory';

import { GENESIS_BOUND_RADIUS } from './scenes/GenesisScene';

export class ThreeEngine implements GraphicsScene {

  private renderer: THREE.WebGLRenderer | null = null;

  private scene: THREE.Scene | null = null;

  private camera: THREE.PerspectiveCamera | null = null;

  private composition: ThreeComposition | null = null;

  private container: HTMLElement | null = null;

  private frameId = 0;

  private running = false;

  private lastFrame = 0;

  private elapsed = 0;

  private shaderMaterials: THREE.ShaderMaterial[] = [];

  constructor(

    private readonly quality: QualitySettings,

    private readonly variant: ThreeSceneVariant = 'network',

  ) {}

  async mount(container: HTMLElement): Promise<void> {

    this.container = container;

    const width = Math.max(
      container.clientWidth,
      1,
    );

    const height = Math.max(
      container.clientHeight,
      1,
    );

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(
      45,
      width / height,
      0.1,
      100,
    );

    this.configureCamera();

    this.renderer = new THREE.WebGLRenderer({

      alpha: true,

      antialias: true,

      powerPreference: 'default',
    });

    this.renderer.setPixelRatio(
      this.quality.pixelRatio,
    );

    this.renderer.setSize(
      width,
      height,
      false,
    );

    this.renderer.setClearColor(
      0x060810,
      0,
    );

    this.renderer.outputColorSpace =
      THREE.SRGBColorSpace;

    this.renderer.domElement.setAttribute(
      'aria-hidden',
      'true',
    );

    container.appendChild(
      this.renderer.domElement,
    );

    this.composition = createThreeComposition(

      this.variant,

      this.quality.particleCount,
    );

    this.scene.add(
      this.composition.group,
    );

this.shaderMaterials = [];

this.scene.traverse(object => {

  if (
    object instanceof THREE.Mesh ||
    object instanceof THREE.Points ||
    object instanceof THREE.LineSegments
  ) {

    const materials = Array.isArray(object.material)
      ? object.material
      : [object.material];

    materials.forEach(material => {

      if (material instanceof THREE.ShaderMaterial) {

        this.shaderMaterials.push(material);

        if (material.uniforms.uPixelRatio) {

          material.uniforms.uPixelRatio.value =
            this.quality.pixelRatio;
        }
      }
    });
  }
});

    this.elapsed = 0;

    this.render();
  }

  private configureCamera(): void {

    if (!this.camera) return;

    if (this.variant === 'genesis') {
      // Fit the complete spherical bound in both axes, including all orbits.
      // The tangent cone gives the correct perspective fit, not just a flat box.
      const halfVertical = THREE.MathUtils.degToRad(this.camera.fov * 0.5);
      const limitingTan = Math.tan(halfVertical) * Math.min(1, this.camera.aspect);
      const safeHalfAngle = Math.atan(limitingTan * 0.92);
      const distance = GENESIS_BOUND_RADIUS / Math.sin(safeHalfAngle);
      this.camera.position.set(0, 0, distance);
      this.camera.far = Math.max(100, distance + GENESIS_BOUND_RADIUS * 2);
      this.camera.lookAt(0, 0, 0);
      this.camera.updateProjectionMatrix();
      return;
    }

    const distance = this.variant === 'convergence' ? 11 : 9;

    const aspectCorrection =
      Math.max(1, 1.1 / this.camera.aspect);

    this.camera.position.set(
      0,
      0,
      distance * aspectCorrection,
    );

    this.camera.lookAt(0, 0, 0);
  }

  private render(): void {

    if (
      !this.renderer ||
      !this.scene ||
      !this.camera
    ) {
      return;
    }

    this.renderer.render(
      this.scene,
      this.camera,
    );
  }

  private animate = (time: number): void => {

    if (!this.running) return;

    const interval =
      1000 / this.quality.targetFPS;

    const elapsed =
      time - this.lastFrame;

    if (elapsed >= interval - 0.5) {

      const delta =
        Math.min(elapsed / 1000, 0.1);

      this.lastFrame = time;

      this.elapsed += delta;
      
      for (const material of this.shaderMaterials) {

  if (material.uniforms.uTime) {

    material.uniforms.uTime.value =
      this.elapsed;
  }
}

      this.composition?.update(
        delta,
        this.elapsed,
      );

      this.render();
    }

    this.frameId =
      requestAnimationFrame(this.animate);
  };

  start(): void {

    if (
      this.running ||
      this.quality.reducedMotion
    ) {
      return;
    }

    this.running = true;

    this.lastFrame = performance.now();

    this.frameId =
      requestAnimationFrame(this.animate);
  }

  stop(): void {

    this.running = false;

    cancelAnimationFrame(this.frameId);

    this.frameId = 0;
  }

  resize(): void {

    if (
      !this.container ||
      !this.renderer ||
      !this.camera
    ) {
      return;
    }

    const width = Math.max(
      this.container.clientWidth,
      1,
    );

    const height = Math.max(
      this.container.clientHeight,
      1,
    );

    this.camera.aspect = width / height;

    this.configureCamera();

    this.camera.updateProjectionMatrix();

    this.renderer.setSize(
      width,
      height,
      false,
    );

    this.render();
  }

  destroy(): void {
    
    this.shaderMaterials = [];

    this.stop();

    this.scene?.traverse(object => {

      if (
        object instanceof THREE.Points ||
        object instanceof THREE.LineSegments ||
        object instanceof THREE.Mesh
      ) {

        object.geometry.dispose();

        const materials =
          Array.isArray(object.material)
            ? object.material
            : [object.material];

        materials.forEach(material => {

          material.dispose();
        });
      }
    });

    this.renderer?.dispose();

    this.renderer?.forceContextLoss();

    this.renderer?.domElement.remove();

    this.scene?.clear();

    this.renderer = null;

    this.scene = null;

    this.camera = null;

    this.composition = null;

    this.container = null;

    this.elapsed = 0;
  }
}
