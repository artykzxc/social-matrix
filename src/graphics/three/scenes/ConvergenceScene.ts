
import * as THREE from 'three';

import type { ThreeComposition } from './types';

export function createConvergenceScene(
  particleCount: number,
): ThreeComposition {

  const group = new THREE.Group();

  const count = particleCount * 4;

  const positions = new Float32Array(count * 3);

  const colors = new Float32Array(count * 3);

  const palette = [
    new THREE.Color('#38bdf8'),
    new THREE.Color('#8b5cf6'),
    new THREE.Color('#2dd4bf'),
  ];

  const particles = Array.from(
    { length: count },
    (_, i) => ({

      arm: i % 3,

      progress: Math.random(),

      speed: 0.025 + Math.random() * 0.035,

      offset: (Math.random() - 0.5) * 0.35,

      height: (Math.random() - 0.5) * 0.5,
    }),
  );

  particles.forEach((particle, i) => {

    const color = palette[particle.arm];

    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  });

  const geometry = new THREE.BufferGeometry();

  const positionAttribute =
    new THREE.BufferAttribute(
      positions,
      3,
    );

  positionAttribute.setUsage(
    THREE.DynamicDrawUsage,
  );

  geometry.setAttribute(
    'position',
    positionAttribute,
  );

  geometry.setAttribute(
    'color',
    new THREE.BufferAttribute(colors, 3),
  );

  const material = new THREE.PointsMaterial({
    size: 0.045,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const stream = new THREE.Points(
    geometry,
    material,
  );

  stream.frustumCulled = false;

  group.add(stream);

  // CENTRAL CORE

  const core = new THREE.Group();

  for (let i = 0; i < 5; i++) {

    const shell = new THREE.Mesh(

      new THREE.SphereGeometry(
        0.15 + i * 0.11,
        24,
        24,
      ),

      new THREE.MeshBasicMaterial({
        color: i === 0
          ? '#f8fafc'
          : palette[i % 3],

        transparent: true,

        opacity: i === 0
          ? 0.8
          : 0.07,

        depthWrite: false,

        blending: THREE.AdditiveBlending,
      }),
    );

    core.add(shell);
  }

  group.add(core);

  const updateParticles = (
    delta: number,
    elapsed: number,
  ) => {

    particles.forEach((particle, i) => {

      particle.progress =
        (
          particle.progress -
          delta * particle.speed +
          1
        ) % 1;

      const t = particle.progress;

      const radius =
        0.25 + t * 4.5;

      const angle =
        particle.arm * Math.PI * 2 / 3 +
        t * Math.PI * 3.5 +
        elapsed * 0.12;

      positionAttribute.setXYZ(

        i,

        Math.cos(angle) *
          (radius + particle.offset),

        Math.sin(angle) *
          radius * 0.65,

        particle.height * radius +
          Math.sin(t * Math.PI * 2) * 0.3,
      );
    });

    positionAttribute.needsUpdate = true;
  };

  updateParticles(0, 0);

  group.rotation.x = 0.25;

  return {

    group,

    update(delta, elapsed) {

      updateParticles(delta, elapsed);

      const scale =
        1 + Math.sin(elapsed * 1.5) * 0.12;

      core.scale.setScalar(scale);

      group.rotation.z += delta * 0.025;
    },
  };
}
