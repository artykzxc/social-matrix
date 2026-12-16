import * as THREE from 'three';
import { adaptResolution } from './AdaptiveResolution';

// SOCIAL ORBIT 2.0 — Spatial Intelligence.
// Conceptual social environment: one individual, three levels, 3/3/4 nodes.
// Distances and signals are illustrative, not empirical network measurements.
const SELECTOR = 'section[data-title="Человек внутри общества"]';
const LEVELS = [
  { name: 'Близкие', color: 0x38bdf8, radius: 1.03, count: 3, tilt: .55, yaw: -.24, phase: .35 },
  { name: 'Группы', color: 0x2dd4bf, radius: 1.72, count: 3, tilt: .88, yaw: .37, phase: 1.1 },
  { name: 'Общество', color: 0xa78bfa, radius: 2.43, count: 4, tilt: .62, yaw: -.31, phase: .72 },
] as const;

function opticalMaterial(color: number) {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(color).multiplyScalar(.36),
    metalness: .32, roughness: .23, clearcoat: .95,
    clearcoatRoughness: .17, emissive: color, emissiveIntensity: .20,
  });
}

function rimMaterial(color: number) {
  return new THREE.ShaderMaterial({
    uniforms: { tint: { value: new THREE.Color(color) } },
    vertexShader: `varying vec3 N; varying vec3 V;
      void main(){vec4 p=modelViewMatrix*vec4(position,1.);
      N=normalize(normalMatrix*normal);V=normalize(-p.xyz);
      gl_Position=projectionMatrix*p;}`,
    fragmentShader: `uniform vec3 tint; varying vec3 N; varying vec3 V;
      void main(){float f=pow(1.-max(0.,dot(normalize(N),normalize(V))),2.5);
      gl_FragColor=vec4(tint,f*.64);
      #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
}

export function mountSocialOrbit3D(): () => void {
  const svg = document.querySelector<SVGSVGElement>(`${SELECTOR} .scientific-visual > svg`);
  const host = svg?.parentElement;
  if (!svg || !host) return () => {};
  const fallback = svg;
  const previousVisibility = fallback.style.visibility;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let renderer: THREE.WebGLRenderer;
  try { renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true }); }
  catch { return () => {}; }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, .1, 100);
  const root = new THREE.Group();
  scene.add(root);
  const layer = document.createElement('div');
  layer.className = 'social-orbit-3d';
  layer.setAttribute('role', 'img');
  layer.setAttribute('aria-label', 'Условная модель социального окружения: индивид в центре, близкие, группы и общество');
  layer.style.cssText = 'position:absolute;inset:3px 10px 38px;display:block;visibility:hidden;pointer-events:none;overflow:hidden;z-index:1';
  const viewport = document.createElement('div');
  viewport.style.cssText = 'position:absolute;inset:0 0 38px;overflow:hidden';
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'display:block;width:100%;height:100%';
  viewport.append(canvas);
  layer.append(viewport);
  const legend = document.createElement('div');
  legend.setAttribute('aria-hidden', 'true');
  legend.style.cssText = 'position:absolute;bottom:0;left:0;right:0;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:5px 17px;font:650 17px/1.25 system-ui,sans-serif;color:#edf6ff';
  for (const entry of [{ name: 'Индивид', color: 0xe0faff }, ...LEVELS]) {
    const item = document.createElement('span');
    item.style.cssText = 'display:inline-flex;align-items:center;gap:6px;white-space:nowrap';
    const dot = document.createElement('i');
    const color = `#${entry.color.toString(16).padStart(6, '0')}`;
    dot.style.cssText = `display:block;width:9px;height:9px;border-radius:50%;background:${color};box-shadow:0 0 7px ${color}`;
    item.append(dot, document.createTextNode(entry.name));
    legend.append(item);
  }
  layer.append(legend);

  let frame = 0, disposed = false, width = 0, height = 0;
  let observer: ResizeObserver | undefined;
  const start = performance.now();
  const rings: { tilt: THREE.Group; spin: THREE.Group; accents: THREE.Group; phase: number }[] = [];
  const signals: { mesh: THREE.Mesh; end: THREE.Vector3; phase: number }[] = [];
  const geometry = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const geo = <T extends THREE.BufferGeometry>(g: T): T => { geometry.add(g); return g; };
  const mat = <T extends THREE.Material>(m: T): T => { materials.add(m); return m; };

  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(frame);
    observer?.disconnect();
    reduced.removeEventListener('change', restart);
    canvas.removeEventListener('webglcontextlost', lost);
    fallback.style.visibility = previousVisibility;
    layer.remove();
    geometry.forEach(g => g.dispose());
    materials.forEach(m => m.dispose());
    scene.clear();
    renderer.dispose();
    renderer.forceContextLoss();
  }
  function lost(event: Event) { event.preventDefault(); dispose(); }

  const core = new THREE.Group();
  root.add(core);
  function render(now: number) {
    if (disposed) return;
    frame = 0;
    try {
      const w = viewport.clientWidth, h = viewport.clientHeight;
      if (!w || !h) return; // Keep SVG visible until layout is ready.
      if (w !== width || h !== height) {
        width = w; height = h;
        camera.aspect = w / h;
        // Conservative sphere bound includes the outer node cages and rail details.
        // Reserve a small screen-space margin in both portrait and landscape.
        const halfAngle = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.min(1, camera.aspect) * .98);
        camera.position.set(0, 0, 2.69 / Math.sin(halfAngle));
        camera.lookAt(0, 0, 0);
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      }
      const t = reduced.matches ? 3 : Math.max(0, (now - start) / 1000);
      root.rotation.y = .13 + (reduced.matches ? 0 : Math.sin(t * .23) * .19);
      root.rotation.x = -.10 + (reduced.matches ? 0 : Math.sin(t * .19) * .10);
      core.rotation.y = t * .23;
      core.rotation.x = .12 + (reduced.matches ? 0 : Math.sin(t * .26) * .09);
      core.scale.setScalar(reduced.matches ? 1 : .97 + .03 * Math.sin(t * 1.7));
      rings.forEach((ring, i) => {
        const p = reduced.matches ? 1 : THREE.MathUtils.smoothstep(t, .12 + i * .24, .95 + i * .24);
        ring.tilt.scale.setScalar(Math.max(.001, p));
        ring.spin.rotation.z = ring.phase + (i % 2 ? -1 : 1) * t * (.105 - i * .022);
        ring.accents.rotation.z = -ring.phase + (i % 2 ? 1 : -1) * t * .045;
      });
      signals.forEach(signal => {
        const p = (t * .30 + signal.phase) % 1;
        signal.mesh.visible = !reduced.matches && t > 1.5 && p > .10 && p < .92;
        const startFraction = .52 / signal.end.length();
        signal.mesh.position.copy(signal.end).multiplyScalar(startFraction + (1 - startFraction) * p);
        signal.mesh.scale.setScalar(.75 + .25 * Math.sin(Math.PI * p));
      });
      if (!reduced.matches) adaptResolution(renderer);
      renderer.render(scene, camera);
      layer.style.visibility = 'visible';
      fallback.style.visibility = 'hidden';
      if (!reduced.matches) frame = requestAnimationFrame(render);
    } catch (error) {
      console.warn('[SocialOrbit3D] SVG fallback', error);
      dispose();
    }
  }
  function restart() {
    if (disposed) return;
    cancelAnimationFrame(frame);
    frame = 0;
    render(performance.now());
  }

  try {
    renderer.setClearColor(0, 0);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    scene.add(new THREE.HemisphereLight(0xb9e9ff, 0x121b36, 1.35));
    const key = new THREE.DirectionalLight(0xe3f8ff, 3.1);
    key.position.set(-3, 5, 7); scene.add(key);
    const rim = new THREE.DirectionalLight(0xa78bfa, 2.6);
    rim.position.set(5, -2, -4); scene.add(rim);
    const fill = new THREE.DirectionalLight(0x2dd4bf, .75);
    fill.position.set(-5, -3, 2); scene.add(fill);

    const sphere = geo(new THREE.SphereGeometry(1, 48, 32));
    const nodeSphere = geo(new THREE.SphereGeometry(1, 24, 16));
    const body = new THREE.Mesh(sphere, mat(opticalMaterial(0x259fdf)));
    body.scale.setScalar(.46); core.add(body);
    const shell = new THREE.Mesh(sphere, mat(rimMaterial(0x7dd3fc)));
    shell.scale.setScalar(.485); core.add(shell);
    // A fine geodesic cage creates a readable three-dimensional silhouette.
    const cageBase = geo(new THREE.IcosahedronGeometry(.505, 1));
    const cage = new THREE.LineSegments(geo(new THREE.WireframeGeometry(cageBase)),
      mat(new THREE.LineBasicMaterial({ color: 0x8cddff, transparent: true, opacity: .42, depthWrite: false })));
    core.add(cage);
    const coreRingGeo = geo(new THREE.TorusGeometry(.565, .017, 8, 96));
    const coreRingMat = mat(new THREE.MeshBasicMaterial({ color: 0xb6efff, transparent: true, opacity: .76 }));
    for (const [x, y] of [[.7, .35], [-.72, .85]]) {
      const coreRing = new THREE.Mesh(coreRingGeo, coreRingMat);
      coreRing.rotation.set(x!, y!, 0); core.add(coreRing);
    }
    const pulseGeometry = geo(new THREE.SphereGeometry(.047, 12, 8));
    const nodeCageBase = geo(new THREE.IcosahedronGeometry(1, 0));
    const nodeCageGeo = geo(new THREE.WireframeGeometry(nodeCageBase));
    LEVELS.forEach((level, i) => {
      const tilt = new THREE.Group(), spin = new THREE.Group();
      tilt.rotation.set(level.tilt, level.yaw, i === 1 ? .15 : -.12);
      const accents = new THREE.Group();
      tilt.add(spin, accents); root.add(tilt);
      rings.push({ tilt, spin, accents, phase: level.phase });
      const railMat = mat(new THREE.MeshBasicMaterial({ color: level.color, transparent: true, opacity: .88 }));
      const ring = new THREE.Mesh(geo(new THREE.TorusGeometry(level.radius, .020, 8, 144)), railMat);
      tilt.add(ring);
      const innerRail = new THREE.Mesh(geo(new THREE.TorusGeometry(level.radius - .073, .008, 6, 128)),
        mat(new THREE.MeshBasicMaterial({ color: level.color, transparent: true, opacity: .42, depthWrite: false })));
      tilt.add(innerRail);
      const band = new THREE.Mesh(geo(new THREE.RingGeometry(level.radius - .073, level.radius + .014, 144)),
        mat(new THREE.MeshBasicMaterial({ color: level.color, side: THREE.DoubleSide, transparent: true, opacity: .10, depthWrite: false })));
      tilt.add(band);
      const halo = new THREE.Mesh(geo(new THREE.TorusGeometry(level.radius, .047, 8, 144)),
        mat(new THREE.MeshBasicMaterial({ color: level.color, transparent: true, opacity: .14, depthWrite: false, blending: THREE.AdditiveBlending })));
      tilt.add(halo);
      // Bright arc sections are decorative rail accents, not additional social ties.
      const accentGeo = geo(new THREE.TorusGeometry(level.radius, .028, 8, 32, .46));
      const accentMat = mat(new THREE.MeshBasicMaterial({ color: new THREE.Color(level.color).lerp(new THREE.Color(0xffffff), .48) }));
      for (let j = 0; j < 3; j++) {
        const arc = new THREE.Mesh(accentGeo, accentMat);
        arc.rotation.z = j * Math.PI * 2 / 3 + i * .4;
        accents.add(arc);
      }
      const ticks: THREE.Vector3[] = [];
      for (let j = 0; j < 48; j++) {
        const a = j * Math.PI / 24;
        const direction = new THREE.Vector3(Math.cos(a), Math.sin(a), 0);
        ticks.push(direction.clone().multiplyScalar(level.radius + .038), direction.multiplyScalar(level.radius + (j % 4 === 0 ? .115 : .070)));
      }
      tilt.add(new THREE.LineSegments(geo(new THREE.BufferGeometry().setFromPoints(ticks)),
        mat(new THREE.LineBasicMaterial({ color: level.color, transparent: true, opacity: .58 }))));
      const nodeMat = mat(opticalMaterial(level.color));
      const nodeRim = mat(rimMaterial(level.color));
      const nodeCageMat = mat(new THREE.LineBasicMaterial({ color: new THREE.Color(level.color).lerp(new THREE.Color(0xffffff), .28), transparent: true, opacity: .67, depthWrite: false }));
      const lineMat = mat(new THREE.MeshBasicMaterial({ color: level.color, transparent: true, opacity: .44, depthWrite: false }));
      const pulseMat = mat(new THREE.MeshBasicMaterial({ color: new THREE.Color(level.color).lerp(new THREE.Color(0xffffff), .55) }));
      for (let j = 0; j < level.count; j++) {
        const a = j * 2 * Math.PI / level.count;
        const point = new THREE.Vector3(Math.cos(a) * level.radius, Math.sin(a) * level.radius, 0);
        const node = new THREE.Mesh(nodeSphere, nodeMat);
        node.position.copy(point); node.scale.setScalar(.143 + i * .012); spin.add(node);
        const nodeGlow = new THREE.Mesh(nodeSphere, nodeRim);
        nodeGlow.position.copy(point); nodeGlow.scale.setScalar(.158 + i * .012); spin.add(nodeGlow);
        const nodeCage = new THREE.LineSegments(nodeCageGeo, nodeCageMat);
        nodeCage.position.copy(point); nodeCage.scale.setScalar(.18 + i * .012);
        nodeCage.rotation.set(.25 + j * .4, .35 + i * .25, .12); spin.add(nodeCage);
        const path = new THREE.LineCurve3(point.clone().normalize().multiplyScalar(.52), point);
        spin.add(new THREE.Mesh(geo(new THREE.TubeGeometry(path, 1, .012, 6, false)), lineMat));
        const pulse = new THREE.Mesh(pulseGeometry, pulseMat);
        spin.add(pulse); signals.push({ mesh: pulse, end: point, phase: (i * .31 + j / level.count) % 1 });
      }
    });
    host.append(layer);
    canvas.addEventListener('webglcontextlost', lost);
    reduced.addEventListener('change', restart);
    observer = new ResizeObserver(restart);
    observer.observe(viewport);
    restart();
  } catch (error) {
    console.warn('[SocialOrbit3D] SVG fallback', error);
    dispose();
  }
  return dispose;
}
