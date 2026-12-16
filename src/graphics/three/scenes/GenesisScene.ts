import * as THREE from 'three';
import { createParticleGlow } from '../shaders/ParticleGlow';
import type { ThreeComposition } from './types';

// All visible geometry stays inside this sphere, including orbit satellites.
// ThreeEngine uses the same bound to fit the perspective camera on resize.
export const GENESIS_BOUND_RADIUS = 2.95;
const RADIUS = 2.32;
const PALETTE = [0x59d9ff, 0xa89bff, 0x50e4ce];

function createSurface(): THREE.Mesh {
  return new THREE.Mesh(
    new THREE.SphereGeometry(RADIUS, 80, 56),
    new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        varying vec3 vNormal;
        varying vec3 vView;
        varying vec3 vLocal;
        void main() {
          vec4 p = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vView = -p.xyz;
          vLocal = normalize(position);
          gl_Position = projectionMatrix * p;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vNormal;
        varying vec3 vView;
        varying vec3 vLocal;
        void main() {
          vec3 n = normalize(vNormal);
          vec3 v = normalize(vView);
          vec3 local = normalize(vLocal);
          // A broad studio key, violet fill and a narrow edge reflection.
          vec3 key = normalize(vec3(-0.72, 0.58, 0.72));
          vec3 fill = normalize(vec3(0.84, -0.24, 0.24));
          float diffuse = max(dot(n, key), 0.0);
          float secondary = max(dot(n, fill), 0.0);
          float facing = clamp(dot(n, v), 0.0, 1.0);
          float rim = pow(1.0 - facing, 3.4);
          float gloss = pow(max(dot(reflect(-key, n), v), 0.0), 52.0);
          float broad = pow(max(dot(reflect(-key, n), v), 0.0), 9.0);
          float fillGloss = pow(max(dot(reflect(-fill, n), v), 0.0), 24.0);
          // Dark optical body: retain shadow rather than washing the sphere out.
          vec3 color = vec3(0.003, 0.008, 0.022);
          color += pow(diffuse, 1.45) * vec3(0.012, 0.055, 0.105);
          color += secondary * vec3(0.037, 0.014, 0.085);
          color += broad * vec3(0.023, 0.080, 0.145);
          color += gloss * vec3(0.35, 0.65, 0.83);
          color += fillGloss * vec3(0.13, 0.055, 0.27);
          vec3 rimColor = mix(vec3(0.035, 0.37, 0.57), vec3(0.26, 0.075, 0.48), smoothstep(-0.65, 0.75, n.x));
          color += rim * rimColor * (0.60 + 0.40 * diffuse);
          // Fine anti-aliased spherical engraving; subordinate to the network.
          float lon = atan(local.z, local.x);
          float lat = asin(clamp(local.y, -1.0, 1.0));
          float meridian = abs(sin(lon * 12.0));
          float parallel = abs(sin(lat * 12.0));
          float m = 1.0 - smoothstep(0.035, 0.035 + max(fwidth(meridian), 0.025), meridian);
          float p = 1.0 - smoothstep(0.035, 0.035 + max(fwidth(parallel), 0.025), parallel);
          m *= smoothstep(0.04, 0.30, 1.0 - abs(local.y));
          color += max(m, p) * vec3(0.010, 0.031, 0.053) * (0.25 + facing * 0.75);
          gl_FragColor = vec4(color, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    }),
  );
}

function createHalo(): THREE.Mesh {
  // Soft radial halo, no full-screen bloom or post-processing pass.
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(5.8, 5.8),
    new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          float a = exp(-r * r * 3.5) * (1.0 - smoothstep(0.64, 1.0, r));
          vec3 tint = mix(vec3(0.04, 0.26, 0.46), vec3(0.23, 0.09, 0.45), smoothstep(-0.8, 0.8, p.x));
          gl_FragColor = vec4(tint, a * 0.29);
          #include <colorspace_fragment>
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  // Behind the globe; the shader is fully transparent outside its circular radius.
  mesh.position.z = -0.4;
  mesh.renderOrder = -1;
  return mesh;
}

export function createGenesisScene(particleCount: number): ThreeComposition {
  const group = new THREE.Group();
  const globe = new THREE.Group();
  group.add(createHalo(), globe);
  globe.add(createSurface());
  globe.rotation.set(0.18, 0.32, -0.10);

  // Local studio lights affect only the physical hub meshes in this scene.
  const keyLight = new THREE.DirectionalLight(0xbceeff, 2.2);
  keyLight.position.set(-3, 4, 5);
  const fillLight = new THREE.DirectionalLight(0xb4a0ff, 1.4);
  fillLight.position.set(4, -1, 2);
  group.add(new THREE.AmbientLight(0x9ab8dc, 0.65), keyLight, fillLight);

  // Deterministic Fibonacci sphere: no flattened random particle cloud.
  const count = Math.max(48, Math.min(100, Math.round(particleCount / 3)));
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const directions: THREE.Vector3[] = [];
  const colors: THREE.Color[] = [];
  const positions: number[] = [];
  const pointColors: number[] = [];
  const palette = PALETTE.map(color => new THREE.Color(color));

  for (let i = 0; i < count; i++) {
    const y = 1 - 2 * (i + 0.5) / count;
    const radial = Math.sqrt(1 - y * y);
    const theta = goldenAngle * i;
    const dir = new THREE.Vector3(Math.cos(theta) * radial, y, Math.sin(theta) * radial);
    const sector = Math.floor(((theta % (2 * Math.PI)) / (2 * Math.PI)) * 3);
    const color = palette[sector]!;
    directions.push(dir);
    colors.push(color);
    positions.push(...dir.clone().multiplyScalar(RADIUS + 0.055).toArray());
    pointColors.push(color.r, color.g, color.b);
  }

  // Batched great-circle-like arcs, slightly above the opaque surface.
  // Back-side nodes and links are occluded naturally by the globe.
  const edgePositions: number[] = [];
  const edgeColors: number[] = [];
  const edges = new Set<string>();
  const routes: Array<{ a: THREE.Vector3; b: THREE.Vector3; phase: number }> = [];
  const onSurface = (a: THREE.Vector3, b: THREE.Vector3, t: number, lift: number) =>
    a.clone().lerp(b, t).normalize().multiplyScalar(RADIUS + lift);

  function connect(i: number, j: number, bridge = false): void {
    const id = `${Math.min(i, j)}:${Math.max(i, j)}`;
    if (i === j || edges.has(id)) return;
    edges.add(id);
    const a = directions[i]!, b = directions[j]!;
    const tint = colors[i]!.clone().lerp(colors[j]!, 0.5);
    if (bridge) tint.lerp(new THREE.Color(0xc9efff), 0.55);
    if (bridge) {
      // Raised fiber links are actual 3D tubes, not just screen-space lines.
      const points = Array.from({ length: 19 }, (_, k) => {
        const t = k / 18;
        return onSurface(a, b, t, 0.055 + 0.095 * Math.sin(Math.PI * t));
      });
      const curve = new THREE.CatmullRomCurve3(points);
      globe.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.012, 6, false),
        new THREE.MeshBasicMaterial({ color: tint, transparent: true, opacity: 0.90, depthWrite: false })));
      routes.push({ a, b, phase: routes.length * 0.23 });
      return;
    }
    const segments = 10;
    for (let k = 0; k < segments; k++) {
      const t0 = k / segments, t1 = (k + 1) / segments;
      edgePositions.push(...onSurface(a, b, t0, 0.038).toArray(), ...onSurface(a, b, t1, 0.038).toArray());
      edgeColors.push(tint.r, tint.g, tint.b, tint.r, tint.g, tint.b);
    }
  }

  directions.forEach((a, i) => {
    const nearest = directions.map((b, j) => ({ j, distance: a.distanceToSquared(b) }))
      .filter(item => item.j !== i)
      .sort((a, b) => a.distance - b.distance);
    nearest.slice(0, i % 4 === 0 ? 3 : 2).forEach(item => connect(i, item.j));
    if (i % 9 === 0) {
      const bridge = nearest.find(item => item.distance > 0.65 && item.distance < 1.35);
      if (bridge) connect(i, bridge.j, true);
    }
  });

  const edgeGeometry = new THREE.BufferGeometry();
  edgeGeometry.setAttribute('position', new THREE.Float32BufferAttribute(edgePositions, 3));
  edgeGeometry.setAttribute('color', new THREE.Float32BufferAttribute(edgeColors, 3));
  globe.add(new THREE.LineSegments(edgeGeometry, new THREE.LineBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0.83, depthWrite: false,
  })));

  const nodeGeometry = new THREE.BufferGeometry();
  nodeGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  nodeGeometry.setAttribute('color', new THREE.Float32BufferAttribute(pointColors, 3));
  const nodeGlow = createParticleGlow({ size: 17, opacity: 0.96, intensity: 1.4, vertexColors: true });
  globe.add(new THREE.Points(nodeGeometry, nodeGlow));

  // A small number of physical hub nodes makes the depth obvious on a projector.
  for (let i = 0; i < count; i += 7) {
    const tint = colors[i]!;
    const hub = new THREE.Mesh(new THREE.SphereGeometry(i % 21 === 0 ? 0.083 : 0.063, 20, 14),
      new THREE.MeshPhongMaterial({ color: tint, emissive: tint.clone().multiplyScalar(0.30),
        specular: 0xe1f7ff, shininess: 75 }));
    const normal = directions[i]!;
    hub.position.copy(normal).multiplyScalar(RADIUS + 0.065);
    globe.add(hub);
    if (i % 21 === 0) {
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.008, 6, 32),
        new THREE.MeshBasicMaterial({ color: tint, transparent: true, opacity: 0.70, depthWrite: false }));
      collar.position.copy(normal).multiplyScalar(RADIUS + 0.037);
      collar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
      globe.add(collar);
    }
  }

  const signals = routes.map(route => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.047, 12, 8),
      new THREE.MeshBasicMaterial({ color: 0xc8f6ff }));
    const t = route.phase % 1;
    mesh.position.copy(onSurface(route.a, route.b, t, 0.055 + 0.095 * Math.sin(Math.PI * t)));
    mesh.scale.setScalar(Math.max(0.001, Math.min(1, t * 12, (1 - t) * 12)));
    globe.add(mesh);
    return { ...route, mesh };
  });

  // Three orbital planes, each with a restrained luminous arc and satellite.
  const orbitSettings = [
    { radius: 2.52, x: 1.12, y: 0.20, z: -0.38, color: 0x63dcff, speed: 0.31 },
    { radius: 2.66, x: 0.60, y: 1.05, z: 0.66, color: 0xa899ff, speed: -0.23 },
    { radius: 2.80, x: 1.36, y: -0.74, z: 0.14, color: 0x4de3d2, speed: 0.18 },
  ];
  const orbits = orbitSettings.map((spec, i) => {
    const plane = new THREE.Group();
    plane.rotation.set(spec.x, spec.y, spec.z);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(spec.radius, 0.012, 6, 128),
      new THREE.MeshBasicMaterial({ color: spec.color, transparent: true, opacity: 0.48, depthWrite: false }));
    plane.add(ring);
    // Small scale marks give the orbital system a precision-instrument finish.
    if (i === 2) {
      const ticks: number[] = [];
      for (let j = 0; j < 72; j++) {
        const angle = j / 72 * Math.PI * 2;
        const inner = spec.radius + 0.026;
        const outer = inner + (j % 6 === 0 ? 0.085 : 0.035);
        ticks.push(inner * Math.cos(angle), inner * Math.sin(angle), 0,
          outer * Math.cos(angle), outer * Math.sin(angle), 0);
      }
      const tickGeometry = new THREE.BufferGeometry();
      tickGeometry.setAttribute('position', new THREE.Float32BufferAttribute(ticks, 3));
      plane.add(new THREE.LineSegments(tickGeometry,
        new THREE.LineBasicMaterial({ color: spec.color, transparent: true, opacity: 0.36, depthWrite: false })));
    }
    const runner = new THREE.Group();
    const arc = new THREE.Mesh(new THREE.TorusGeometry(spec.radius, 0.024, 8, 40, 0.48),
      new THREE.MeshBasicMaterial({ color: spec.color, transparent: true, opacity: 0.92, depthWrite: false }));
    const satellite = new THREE.Mesh(new THREE.SphereGeometry(0.065, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xd8f8ff }));
    satellite.position.set(spec.radius * Math.cos(0.48), spec.radius * Math.sin(0.48), 0);
    runner.add(arc, satellite);
    runner.rotation.z = 0.65 + i * 2.1;
    plane.add(runner);
    group.add(plane);
    return { plane, runner, spec, phase: 0.65 + i * 2.1 };
  });

  return {
    group,
    update(_delta, elapsed) {
      globe.rotation.y = 0.32 + elapsed * 0.095;
      globe.rotation.x = 0.18 + Math.sin(elapsed * 0.16) * 0.075;
      nodeGlow.uniforms.uOpacity.value = 0.91 + Math.sin(elapsed * 0.8) * 0.05;
      signals.forEach(signal => {
        const t = (elapsed * 0.22 + signal.phase) % 1;
        // Fade via scale at the ends, avoiding a visible teleport.
        const scale = Math.min(1, t * 12, (1 - t) * 12);
        signal.mesh.scale.setScalar(Math.max(0.001, scale));
        const a = signal.a, b = signal.b;
        signal.mesh.position.copy(a).lerp(b, t).normalize()
          .multiplyScalar(RADIUS + 0.055 + 0.095 * Math.sin(Math.PI * t));
      });
      orbits.forEach(({ plane, runner, spec, phase }) => {
        plane.rotation.y = spec.y + Math.sin(elapsed * 0.16 + phase) * 0.08;
        runner.rotation.z = phase + elapsed * spec.speed;
      });
    },
  };
}
