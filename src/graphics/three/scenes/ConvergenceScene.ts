
import * as THREE from 'three';

import type { ThreeComposition } from './types';

import { createParticleGlow }
  from '../shaders/ParticleGlow';

import { createAtmosphere }
  from '../shaders/Atmosphere';

import { createEnergyCore }
  from '../shaders/EnergyCore';

// ============================================================================
// SOCIAL MATRIX
// CONVERGENCE SCENE — GLSL EDITION
// ============================================================================

export function createConvergenceScene(
  particleCount: number,
): ThreeComposition {

  const group = new THREE.Group();

  // ==========================================================================
  // PROCEDURAL ATMOSPHERE
  // ==========================================================================

  const atmosphere = createAtmosphere(
    '#8b5cf6',
    '#2dd4bf',
  );

  group.add(atmosphere);

  // ==========================================================================
  // PARTICLE SYSTEM
  // ==========================================================================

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

  // ==========================================================================
  // PARTICLE GEOMETRY
  // ==========================================================================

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
    new THREE.BufferAttribute(
      colors,
      3,
    ),
  );

  // ==========================================================================
  // GLSL PARTICLE MATERIAL
  // ==========================================================================

  const material = createParticleGlow({

    size: 7,

    opacity: 0.85,

    intensity: 1.4,

    vertexColors: true,
  });

  const stream = new THREE.Points(
    geometry,
    material,
  );

  stream.frustumCulled = false;

  group.add(stream);

  // ==========================================================================
  // GLSL ENERGY CORE
  // ==========================================================================

  const core = createEnergyCore();

  group.add(core);

  // ==========================================================================
  // PARTICLE MOTION
  // ==========================================================================

  const updateParticles = (
    delta: number,
    elapsed: number,
  ): void => {

    particles.forEach((particle, i) => {

      particle.progress = (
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

      const x =
        Math.cos(angle) *
        (radius + particle.offset);

      const y =
        Math.sin(angle) *
        radius * 0.65;

      const z =
        particle.height * radius +
        Math.sin(t * Math.PI * 2) * 0.3;

      positionAttribute.setXYZ(
        i,
        x,
        y,
        z,
      );
    });

    positionAttribute.needsUpdate = true;
  };

  // ==========================================================================
  // INITIAL STATE
  // ==========================================================================

  updateParticles(0, 0);

  group.rotation.x = 0.25;

  // ==========================================================================
  // SCENE ANIMATION
  // ==========================================================================

  return {

    group,

    update(delta, elapsed) {

      updateParticles(
        delta,
        elapsed,
      );

      // Energy core pulsation

      const scale =
        1 + Math.sin(elapsed * 1.5) * 0.12;

      core.scale.setScalar(scale);

      // Atmospheric movement

      atmosphere.rotation.z =
        Math.sin(elapsed * 0.08) * 0.1;

      // Cinematic rotation

      group.rotation.z +=
        delta * 0.025;
    },
  };
}

