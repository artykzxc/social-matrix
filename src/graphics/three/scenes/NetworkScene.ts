
import * as THREE from 'three';

import type { ThreeComposition } from './types';

interface NetworkNode {
  position: THREE.Vector3;
  group: number;
}

interface NetworkEdge {
  source: THREE.Vector3;
  target: THREE.Vector3;
}

export function createNetworkScene(
  particleCount: number,
): ThreeComposition {

  const group = new THREE.Group();

  const palette = [
    new THREE.Color('#38bdf8'),
    new THREE.Color('#8b5cf6'),
    new THREE.Color('#2dd4bf'),
  ];

  const centers = [
    new THREE.Vector3(-1.65, 0.65, 0),
    new THREE.Vector3(1.65, 0.65, 0),
    new THREE.Vector3(0, -1.3, 0.45),
  ];

  const nodes: NetworkNode[] = [];

  const edges: NetworkEdge[] = [];

  const positions: number[] = [];

  const colors: number[] = [];

  const count = Math.max(
    30,
    Math.floor(particleCount / 3),
  );

  const goldenAngle =
    Math.PI * (3 - Math.sqrt(5));

  for (let cluster = 0; cluster < 3; cluster++) {

    const center = centers[cluster];

    for (let i = 0; i < count; i++) {

      const y = 1 - i / (count - 1) * 2;

      const ring = Math.sqrt(
        Math.max(0, 1 - y * y),
      );

      const angle = goldenAngle * i;

      const radius =
        0.45 + Math.random() * 0.65;

      const position = new THREE.Vector3(
        Math.cos(angle) * ring * radius,
        y * radius,
        Math.sin(angle) * ring * radius,
      ).add(center);

      nodes.push({
        position,
        group: cluster,
      });

      positions.push(
        position.x,
        position.y,
        position.z,
      );

      const color = palette[cluster];

      colors.push(
        color.r,
        color.g,
        color.b,
      );
    }
  }

  // PARTICIPANTS

  const nodeGeometry = new THREE.BufferGeometry();

  nodeGeometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3),
  );

  nodeGeometry.setAttribute(
    'color',
    new THREE.Float32BufferAttribute(colors, 3),
  );

  const nodeMaterial = new THREE.PointsMaterial({
    size: 0.065,
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  group.add(
    new THREE.Points(
      nodeGeometry,
      nodeMaterial,
    ),
  );

  // CONNECTIONS

  const linePositions: number[] = [];

  const lineColors: number[] = [];

  const bridgeColor =
    new THREE.Color('#fbbf24');

  for (let i = 0; i < nodes.length; i++) {

    for (let j = i + 1; j < nodes.length; j++) {

      const a = nodes[i];

      const b = nodes[j];

      const sameGroup =
        a.group === b.group;

      const distance =
        a.position.distanceTo(b.position);

      const connect = sameGroup
        ? distance < 0.55 && Math.random() < 0.65
        : distance < 2.1 && Math.random() < 0.018;

      if (!connect) continue;

      edges.push({
        source: a.position,
        target: b.position,
      });

      linePositions.push(
        a.position.x,
        a.position.y,
        a.position.z,
        b.position.x,
        b.position.y,
        b.position.z,
      );

      const color = sameGroup
        ? palette[a.group]
        : bridgeColor;

      lineColors.push(
        color.r,
        color.g,
        color.b,
        color.r,
        color.g,
        color.b,
      );
    }
  }

  const lineGeometry =
    new THREE.BufferGeometry();

  lineGeometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      linePositions,
      3,
    ),
  );

  lineGeometry.setAttribute(
    'color',
    new THREE.Float32BufferAttribute(
      lineColors,
      3,
    ),
  );

  group.add(
    new THREE.LineSegments(
      lineGeometry,
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    ),
  );

  // INFORMATION PULSES

  const pulseCount =
    Math.min(42, edges.length);

  const pulsePositions =
    new Float32Array(pulseCount * 3);

  const pulses = Array.from(
    { length: pulseCount },
    (_, i) => ({
      edge: edges[
        Math.floor(i * edges.length / pulseCount)
      ],
      progress: Math.random(),
      speed: 0.2 + Math.random() * 0.5,
    }),
  );

  const pulseGeometry =
    new THREE.BufferGeometry();

  const pulseAttribute =
    new THREE.BufferAttribute(
      pulsePositions,
      3,
    );

  pulseAttribute.setUsage(
    THREE.DynamicDrawUsage,
  );

  pulseGeometry.setAttribute(
    'position',
    pulseAttribute,
  );

  const pulseMaterial =
    new THREE.PointsMaterial({
      color: '#fef3c7',
      size: 0.085,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

  const pulsePoints = new THREE.Points(
    pulseGeometry,
    pulseMaterial,
  );

  pulsePoints.frustumCulled = false;

  group.add(pulsePoints);

  const point = new THREE.Vector3();

  const updatePulses = (delta: number) => {

    pulses.forEach((pulse, index) => {

      pulse.progress =
        (pulse.progress + delta * pulse.speed) % 1;

      point.lerpVectors(
        pulse.edge.source,
        pulse.edge.target,
        pulse.progress,
      );

      pulseAttribute.setXYZ(
        index,
        point.x,
        point.y,
        point.z,
      );
    });

    pulseAttribute.needsUpdate = true;
  };

  updatePulses(0);

  group.scale.setScalar(0.85);

  return {

    group,

    update(delta, elapsed) {

      group.rotation.y =
        Math.sin(elapsed * 0.25) * 0.45;

      group.rotation.x =
        Math.sin(elapsed * 0.18) * 0.12;

      updatePulses(delta);
    },
  };
}
