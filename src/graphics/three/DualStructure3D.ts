import { adaptResolution } from './AdaptiveResolution';
import * as THREE from 'three';


// Formal Structure / architectural visualization.
// All materials and geometries belong to the existing scene lifecycle.
function roundedPanel(w: number, h: number, radius: number): THREE.Shape {
  const x = -w / 2, y = -h / 2;
  const s = new THREE.Shape();
  s.moveTo(x + radius, y);
  s.lineTo(x + w - radius, y);
  s.quadraticCurveTo(x + w, y, x + w, y + radius);
  s.lineTo(x + w, y + h - radius);
  s.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  s.lineTo(x + radius, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - radius);
  s.lineTo(x, y + radius);
  s.quadraticCurveTo(x, y, x + radius, y);
  return s;
}

function hexPanel(w: number, h: number): THREE.Shape {
  const s = new THREE.Shape();
  const points = [
    [-w / 2, 0], [-w / 4, -h / 2], [w / 4, -h / 2],
    [w / 2, 0], [w / 4, h / 2], [-w / 4, h / 2]
  ];
  points.forEach(([x, y], i) => i ? s.lineTo(x!, y!) : s.moveTo(x!, y!));
  s.closePath();
  return s;
}

function panelOutline(shape: THREE.Shape, z: number, color: number, opacity: number) {
  const points = shape.getPoints(8);
  const vertices: THREE.Vector3[] = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[i]!, b = points[(i + 1) % points.length]!;
    vertices.push(new THREE.Vector3(a.x, a.y, z), new THREE.Vector3(b.x, b.y, z));
  }
  return new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(vertices),
    new THREE.LineBasicMaterial({ color, transparent: true, opacity })
  );
}

function formalNode(index: number): THREE.Group {
  const group = new THREE.Group();
  const terminal = index >= 3;
  const w = index === 0 ? 1.94 : terminal ? .60 : 1.43;
  const h = index === 0 ? .51 : terminal ? .43 : .46;
  const color = index === 0 ? 0x9deeff : 0x55cde9;
  const shape = terminal ? hexPanel(w, h) : roundedPanel(w, h, .075);

  // Beveled, dark optical housing rather than a solid plastic cube.
  const housing = new THREE.ExtrudeGeometry(shape, {
    depth: .20, bevelEnabled: true, bevelThickness: .035,
    bevelSize: .035, bevelSegments: 3, curveSegments: 8, steps: 1
  });
  housing.translate(0, 0, -.10);
  group.add(new THREE.Mesh(housing, new THREE.MeshPhysicalMaterial({
    color: 0x16445a, metalness: .22, roughness: .29,
    clearcoat: .9, clearcoatRoughness: .22,
    emissive: 0x0b354b, emissiveIntensity: .48
  })));

  // Layered optical face; no costly transmission or environment map.
  const face = terminal ? hexPanel(w * .87, h * .84) : roundedPanel(w - .09, h - .08, .05);
  const glass = new THREE.Mesh(new THREE.ShapeGeometry(face, 8),
    new THREE.MeshBasicMaterial({
      color: 0x12364b, transparent: true, opacity: .87, depthWrite: false
    }));
  glass.position.z = .145;
  group.add(glass);
  group.add(panelOutline(shape, .143, color, .90));
  group.add(panelOutline(face, .151, 0x51c6e5, .38));
  group.add(panelOutline(shape, -.14, 0x2584ad, .55));

  const glow = new THREE.Mesh(new THREE.PlaneGeometry(w + .65, h + .65),
    new THREE.ShaderMaterial({
      uniforms: { tint: { value: new THREE.Color(color) } },
      vertexShader: `varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 vUv; uniform vec3 tint; void main(){vec2 p=abs(vUv-.5)*2.;float d=length(p);float a=pow(max(0.,1.-d),2.);gl_FragColor=vec4(tint,a*.22);}`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    }));
  glow.position.z = -.19;
  group.add(glow);

  if (terminal) {
    const core = new THREE.Mesh(new THREE.ShapeGeometry(hexPanel(.23, .18)),
      new THREE.MeshBasicMaterial({ color: 0x9deeff }));
    core.position.z = .17;
    group.add(core);
    group.add(panelOutline(hexPanel(.36, .27), .17, color, .65));
  } else {
    const accent = new THREE.Mesh(new THREE.PlaneGeometry(w * .62, .022),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .92 }));
    accent.position.set(0, -h / 2 + .055, .17);
    group.add(accent);
  }
  return group;
}

// Distinct ports and rounded orthogonal routes preserve the six logical links.
function formalRoute(from: THREE.Vector3, to: THREE.Vector3, parent: number, child: number) {
  const sign = to.x < from.x ? -1 : 1;
  const a = new THREE.Vector3(from.x + sign * (parent === 0 ? .43 : .29),
    from.y - (parent === 0 ? .255 : .23), .035);
  const b = new THREE.Vector3(to.x, to.y + (child < 3 ? .23 : .215), .035);
  const mid = (a.y + b.y) / 2;
  const r = Math.min(.085, (a.y - b.y) / 4, Math.abs(b.x - a.x) / 4);
  const p1 = new THREE.Vector3(a.x, mid + r, a.z);
  const p2 = new THREE.Vector3(a.x + sign * r, mid, a.z);
  const p3 = new THREE.Vector3(b.x - sign * r, mid, a.z);
  const p4 = new THREE.Vector3(b.x, mid - r, a.z);
  const path = new THREE.CurvePath<THREE.Vector3>();
  path.add(new THREE.LineCurve3(a, p1));
  path.add(new THREE.QuadraticBezierCurve3(p1, new THREE.Vector3(a.x, mid, a.z), p2));
  path.add(new THREE.LineCurve3(p2, p3));
  path.add(new THREE.QuadraticBezierCurve3(p3, new THREE.Vector3(b.x, mid, a.z), p4));
  path.add(new THREE.LineCurve3(p4, b));
  return path;
}

export function mountDualStructure3D(): () => void {
  const slide = document.querySelector<HTMLElement>('section[data-title="Формальные и неформальные группы"]');
  if (!slide) return () => {};
  const svgs = Array.from(slide.querySelectorAll<SVGSVGElement>('svg.matrix-diagram'));
  if (svgs.length !== 2) return () => {};
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const panels = svgs.map(svg => {
    const host = document.createElement('div');
    host.style.cssText='position:relative;width:100%;height:200px;flex:none;display:none;overflow:hidden;pointer-events:none';
    if (svg === svgs[0]) {
      host.setAttribute('role', 'img');
      host.setAttribute('aria-label', 'Формальная иерархия: руководитель, два отдела и четыре участника');
    } else {
      host.setAttribute('role', 'img');
      host.setAttribute('aria-label', 'Неформальная сеть: шесть участников и двенадцать связей');
    }
    svg.after(host); return host;
  });
  let renderer: THREE.WebGLRenderer;
  try { renderer = new THREE.WebGLRenderer({alpha:true,antialias:true}); }
  catch { panels.forEach(p=>p.remove()); return () => {}; }
  renderer.setPixelRatio(Math.min(Math.max(devicePixelRatio,1.5),2));
  renderer.setClearColor(0x000000,0);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xcdeaff,0x202040,2.0));
  for(const [x,y,z,c] of [[-4,5,6,0xffffff],[4,1,-5,0x65baff]]) {
    const light=new THREE.DirectionalLight(c!,3); light.position.set(x!,y!,z!);scene.add(light);
  }
  const camera=new THREE.PerspectiveCamera(38,2,.1,100);
  const groups=[new THREE.Group(),new THREE.Group()]; groups.forEach(g=>scene.add(g));
  const V=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);
  const positions=[ [V(0,1.10,0),V(-1.75,0,0),V(1.75,0,0),V(-2.65,-1.10,0),V(-.85,-1.10,0),V(.85,-1.10,0),V(2.65,-1.10,0)], [V(-2.12,.55,.65),V(-.25,1.02,-.65),V(2.10,.55,.52),V(1.40,-.87,-.62),V(-1.42,-.87,.63),V(.04,-.05,.06)] ];
  const pairs=[[[0,1],[0,2],[1,3],[1,4],[2,5],[2,6]],[[0,1],[1,2],[2,3],[3,4],[4,0],[0,3],[1,4],[2,4],[1,3],[5,0],[5,2],[5,4]]];
  const nodes:THREE.Object3D[][]=[[],[]], edges:THREE.Mesh[][]=[[],[]], pulses:THREE.Mesh[][]=[[],[]];
  const labels:HTMLSpanElement[]=[];
  const canvases=panels.map(p=>{const c=document.createElement('canvas');c.style.cssText='width:100%;height:100%;display:block';p.append(c);return c;});
  const contexts=canvases.map(c=>c.getContext('2d'));
  // Informal Structure: equal-sized optical nodes, with one existing color accent.
  const sphere=new THREE.SphereGeometry(.31,48,32);
  const cageSource=new THREE.IcosahedronGeometry(.344,1);
  const cageGeometry=new THREE.EdgesGeometry(cageSource,8);
  cageSource.dispose();
  const informalPaths: THREE.QuadraticBezierCurve3[]=[];
  const informalTail=new THREE.Vector3();
  const informalDirection=new THREE.Vector3();
  const informalFitPoint=new THREE.Vector3();
  const up=new THREE.Vector3(0,1,0);
  const rim = (color:number) => new THREE.ShaderMaterial({
    uniforms:{ tint:{value:new THREE.Color(color)} },
    vertexShader:`varying vec3 n; varying vec3 v; void main(){vec4 p=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}`,
    fragmentShader:`uniform vec3 tint; varying vec3 n; varying vec3 v; void main(){float f=pow(1.-abs(dot(normalize(n),normalize(v))),2.2);gl_FragColor=vec4(tint*(.55+f*.65),f*.58);}`,
    transparent:true, blending:THREE.AdditiveBlending,depthWrite:false
  });
  const trails:THREE.Mesh[][]=[[],[]];
  const formalPaths: THREE.Curve<THREE.Vector3>[] = [];
  const formalPulseGeo = new THREE.SphereGeometry(.045, 16, 12);
  const pulseGeo=new THREE.SphereGeometry(.048,16,12);
  groups.forEach((g,k)=>{
    const pts=positions[k]!;
    pts.forEach((p,i)=>{
      if (k === 0) {
        const node = formalNode(i);
        node.position.copy(p); g.add(node); nodes[k]!.push(node);
        return;
      }
      const color=i===5?0x2dd4bf:0xa78bfa;
      const node=new THREE.Group();
      node.position.copy(p);g.add(node);nodes[k]!.push(node);
      const mesh=new THREE.Mesh(sphere,new THREE.MeshPhysicalMaterial({
        color:i===5?0x104b50:0x302653, metalness:.20, roughness:.28,
        clearcoat:1, clearcoatRoughness:.18,
        emissive:color, emissiveIntensity:.14
      }));
      node.add(mesh);
      const shell=new THREE.Mesh(sphere,rim(color));
      shell.scale.setScalar(1.045);node.add(shell);
      const cage=new THREE.LineSegments(cageGeometry,new THREE.LineBasicMaterial({
        color, transparent:true, opacity:.52, depthWrite:false
      }));
      cage.rotation.set(.24+i*.39,.36+i*.57,.14);
      node.add(cage);
    });
    pairs[k]!.forEach(([a,b])=>{
      if (k === 0) {
        const path = formalRoute(pts[a!]!, pts[b!]!, a!, b!);
        formalPaths.push(path);
        const edge = new THREE.Mesh(new THREE.TubeGeometry(path, 40, .016, 6, false),
          new THREE.MeshBasicMaterial({ color: 0x7adff4 }));
        const halo = new THREE.Mesh(new THREE.TubeGeometry(path, 40, .043, 6, false),
          new THREE.MeshBasicMaterial({ color: 0x25bce8, transparent: true,
            opacity: .16, blending: THREE.AdditiveBlending, depthWrite: false }));
        edge.add(halo); g.add(edge); edges[k]!.push(edge);
        const pulse = new THREE.Mesh(formalPulseGeo, new THREE.MeshBasicMaterial({ color: 0xe2fbff }));
        g.add(pulse); pulses[k]!.push(pulse);
        const trail = new THREE.Mesh(new THREE.CylinderGeometry(.011, .023, 1, 8),
          new THREE.MeshBasicMaterial({ color: 0x6ee7ff, transparent: true,
            opacity: .62, depthWrite: false }));
        g.add(trail); trails[k]!.push(trail);
        return;
      }
      const color=a===5||b===5?0x5eead4:0xb4a0ff;
      const from=pts[a!]!,to=pts[b!]!;
      const midpoint=from.clone().lerp(to,.5);
      // Slight curvature separates overlapping channels without changing topology.
      midpoint.z+=(informalPaths.length%2===0?1:-1)*.18;
      const path=new THREE.QuadraticBezierCurve3(from,midpoint,to);
      informalPaths.push(path);
      const edge=new THREE.Mesh(new THREE.TubeGeometry(path,24,.018,8,false),
        new THREE.MeshBasicMaterial({color,transparent:true,opacity:0,depthWrite:false}));
      const halo=new THREE.Mesh(new THREE.TubeGeometry(path,24,.043,8,false),
        new THREE.MeshBasicMaterial({color,transparent:true,opacity:0,
          blending:THREE.AdditiveBlending,depthWrite:false}));
      edge.add(halo);g.add(edge);edges[k]!.push(edge);
      const pulse=new THREE.Mesh(pulseGeo,new THREE.MeshBasicMaterial({
        color:a===5||b===5?0xc5fff5:0xf0eaff,transparent:true,opacity:0,depthWrite:false
      }));
      g.add(pulse);pulses[k]!.push(pulse);
      const trail=new THREE.Mesh(new THREE.CylinderGeometry(.012,.021,1,8),
        new THREE.MeshBasicMaterial({color,transparent:true,opacity:0,depthWrite:false,
          blending:THREE.AdditiveBlending}));
      g.add(trail);trails[k]!.push(trail);
    });
  });
  ['Руководитель','Отдел A','Отдел B'].forEach(text=>{const label=document.createElement('span');label.textContent=text;label.setAttribute('aria-hidden','true');label.style.cssText='position:absolute;transform:translate(-50%,-50%);font-size:13px;font-weight:700;color:#effaff;text-shadow:0 1px 3px #071521;white-space:nowrap;line-height:1;pointer-events:none';panels[0]!.append(label);labels.push(label);});
  let frame=0,active=false,failed=false,start=0;
  function stop(){active=false;cancelAnimationFrame(frame);panels.forEach(p=>p.style.display='none');svgs.forEach(s=>s.style.display='');}
  function draw(now:number){
    if(!active)return;
    try {
      const t=reduced.matches?10:(now-start)/1000;
      const adaptiveRatio=adaptResolution(renderer);
      groups.forEach((g,k)=>{
        groups.forEach((other,j)=>other.visible=j===k);
        const host=panels[k]!,canvas=canvases[k]!,ctx=contexts[k];
        const w=host.clientWidth,h=host.clientHeight;if(!w||!h||!ctx)throw Error('Canvas unavailable');
        const ratio=adaptiveRatio;const pw=Math.round(w*ratio),ph=Math.round(h*ratio);
        if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;}
        renderer.setSize(w,h,false);camera.aspect=w/h;camera.position.set(0,0,k===0?Math.max(4.85,10.4/camera.aspect):Math.max(5.25,10.2/camera.aspect));camera.lookAt(0,0,0);camera.updateProjectionMatrix();
        g.rotation.y=k===0?(reduced.matches?.16:.16+Math.sin(t*.48)*.13):(reduced.matches?.30:.30+Math.sin(t*.38)*.32);g.rotation.x=k===0?.10:(reduced.matches?.16:.16+Math.sin(t*.29)*.065);
        if(k===1){
          // Fit every node with margin in both dimensions, including perspective depth.
          g.updateMatrixWorld(true);
          const tangent=Math.tan(THREE.MathUtils.degToRad(camera.fov*.5));
          const radius=.39;
          let distance=4.9;
          for(const point of positions[1]!){
            informalFitPoint.copy(point).applyMatrix4(g.matrixWorld);
            distance=Math.max(distance,informalFitPoint.z+radius+Math.max(
              (Math.abs(informalFitPoint.y)+radius)/(tangent*.92),
              (Math.abs(informalFitPoint.x)+radius)/(tangent*camera.aspect*.92)
            ));
          }
          camera.position.z=distance;camera.updateMatrixWorld(true);
        }
        nodes[k]!.forEach((n,i)=>{
          const progress = Math.max(0,Math.min(1,(t-i*.18)*3));
          n.scale.setScalar(Math.max(.001,1-Math.pow(1-progress,3)));
        });
        edges[k]!.forEach((e,i)=>{
          if(k===0){e.visible=t>.45+i*.13;return;}
          const [a,b]=pairs[1]![i]!;
          const fade=THREE.MathUtils.smoothstep(t,.28+Math.max(a!,b!)*.18,.85+Math.max(a!,b!)*.18);
          e.visible=fade>0;
          if(e.material instanceof THREE.MeshBasicMaterial)e.material.opacity=.76*fade;
          const halo=e.children[0];
          if(halo instanceof THREE.Mesh && halo.material instanceof THREE.MeshBasicMaterial)halo.material.opacity=.12*fade;
        });
        pulses[k]!.forEach((p,i)=>{
          if (k === 0) {
            const path = formalPaths[i]!;
            p.visible = !reduced.matches && t > 2.1;
            const u = (t * .38 + i * .17) % 1;
            p.position.copy(path.getPoint(u));
            const tail = path.getPoint(Math.max(0,u-.045));
            const trail = trails[k]![i]!;
            trail.visible = p.visible;
            trail.position.copy(tail).lerp(p.position,.5);
            const dir = p.position.clone().sub(tail);
            trail.scale.y = Math.max(.001,dir.length());
            if(dir.lengthSq()>1e-8) trail.quaternion.setFromUnitVectors(V(0,1,0),dir.normalize());
            return;
          }
          // Alternate direction on successive passes: no implied chain of command.
          const path=informalPaths[i]!;
          const cycle=t*.30+i*.19;
          const phase=cycle%1;
          const forward=Math.floor(cycle)%2===0;
          const u=forward?phase:1-phase;
          const tailU=THREE.MathUtils.clamp(u+(forward?-.065:.065),0,1);
          const fade=Math.sin(Math.PI*phase);
          p.visible=!reduced.matches&&t>2.1;
          path.getPointAt(u,p.position);
          path.getPointAt(tailU,informalTail);
          if(p.material instanceof THREE.MeshBasicMaterial)p.material.opacity=fade*.95;
          const trail=trails[k]![i]!;
          trail.visible=p.visible;
          trail.position.copy(informalTail).lerp(p.position,.5);
          informalDirection.copy(p.position).sub(informalTail);
          trail.scale.y=Math.max(.001,informalDirection.length());
          if(informalDirection.lengthSq()>1e-8)trail.quaternion.setFromUnitVectors(up,informalDirection.normalize());
          if(trail.material instanceof THREE.MeshBasicMaterial)trail.material.opacity=fade*.55;
        });
        renderer.render(scene,camera);ctx.clearRect(0,0,pw,ph);ctx.drawImage(renderer.domElement,0,0,pw,ph);
        if(k===0)labels.forEach((label,i)=>{const node=nodes[0]![i]!;
          const p=node.localToWorld(V(0,.012,.19)).project(camera);
          const half=i===0?.91:.66;
          const left=node.localToWorld(V(-half,0,.19)).project(camera);
          const right=node.localToWorld(V(half,0,.19)).project(camera);
          const available=Math.abs(right.x-left.x)*w/2;
          label.style.fontSize=`${Math.min(13.5,Math.max(8,available/(i===0?8:5)))}px`;label.style.left=`${(p.x+1)*50}%`;label.style.top=`${(1-p.y)*50}%`;label.style.opacity=t>i*.18+.25?'1':'0';});
      });
      if(!reduced.matches)frame=requestAnimationFrame(draw);
    } catch(error){console.warn('[DualStructure3D]',error);failed=true;stop();}
  }
  function sync(){if(!slide!.classList.contains('present')||document.hidden||failed){stop();return;}if(active)return;active=true;start=performance.now();panels.forEach(p=>p.style.display='block');svgs.forEach(s=>s.style.display='none');draw(start);}
  const observer=new MutationObserver(sync);observer.observe(slide,{attributes:true,attributeFilter:['class']});
  const ro=new ResizeObserver(()=>{if(active&&reduced.matches)draw(performance.now());});panels.forEach(p=>ro.observe(p));
  const lost=(e:Event)=>{e.preventDefault();failed=true;stop();};renderer.domElement.addEventListener('webglcontextlost',lost);document.addEventListener('visibilitychange',sync);sync();
  return ()=>{stop();observer.disconnect();ro.disconnect();document.removeEventListener('visibilitychange',sync);renderer.domElement.removeEventListener('webglcontextlost',lost);const geo=new Set<THREE.BufferGeometry>(),mat=new Set<THREE.Material>();scene.traverse(o=>{if(o instanceof THREE.Mesh || o instanceof THREE.LineSegments){geo.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])mat.add(m);}});geo.forEach(g=>g.dispose());mat.forEach(m=>m.dispose());renderer.dispose();renderer.forceContextLoss();panels.forEach(p=>p.remove());};
}
