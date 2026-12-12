import { createParticleGlow }
  from '../shaders/ParticleGlow';

import { createAtmosphere }
  from '../shaders/Atmosphere';
import * as THREE from 'three';

import type { ThreeComposition } from './types';

export function createGenesisScene(
  particleCount: number,
): ThreeComposition {

  const group = new THREE.Group();
  
  const atmosphere = createAtmosphere(
  '#38bdf8',
  '#8b5cf6',
);

group.add(atmosphere);

  const count = particleCount * 5;

  const positions = new Float32Array(count * 3);

  const colors = new Float32Array(count * 3);

  const palette = [
    new THREE.Color('#38bdf8'),
    new THREE.Color('#818cf8'),
    new THREE.Color('#a78bfa'),
    new THREE.Color('#2dd4bf'),
  ];

  for (let i = 0; i < count; i++) {

    const radius = Math.sqrt(Math.random()) * 5.5;

    const angle = Math.random() * Math.PI * 2;

    positions[i * 3] =
      Math.cos(angle) * radius * 1.5;

    positions[i * 3 + 1] =
      Math.sin(angle) * radius * 0.8;

    positions[i * 3 + 2] =
      (Math.random() - 0.5) * 5;

    const color = palette[i % palette.length];

    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }

  const geometry = new THREE.BufferGeometry();

  geometry.setAttribute(
    'position',
    new THREE.BufferAttribute(positions, 3),
  );

  geometry.setAttribute(
    'color',
    new THREE.BufferAttribute(colors, 3),
  );

  const material = createParticleGlow({

  size: 5,

  opacity: 0.75,

  intensity: 1.3,

  vertexColors: true,
});

  const stars = new THREE.Points(
    geometry,
    material,
  );

  group.add(stars);

  // Orbital rings

  const rings = new THREE.Group();

  for (let i = 0; i < 4; i++) {

    const ringGeometry = new THREE.TorusGeometry(
      2.3 + i * 0.45,
      0.006,
      6,
      160,
    );

    const ringMaterial = new THREE.MeshBasicMaterial({
      color: palette[i],
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const ring = new THREE.Mesh(
      ringGeometry,
      ringMaterial,
    );

    ring.rotation.x = 0.7 + i * 0.3;

    ring.rotation.y = i * 0.45;

    rings.add(ring);
  }

  group.add(rings);

  return {

    group,

    update(delta, elapsed) {

      stars.rotation.z += delta * 0.025;

      stars.rotation.y =
        Math.sin(elapsed * 0.12) * 0.15;

      rings.rotation.y += delta * 0.07;

      rings.rotation.z += delta * 0.035;

      material.uniforms.uOpacity.value =
        0.65 + Math.sin(elapsed * 0.7) * 0.12;
    },
  };
}
