import { adaptResolution } from './AdaptiveResolution';
import * as THREE from 'three';

// Preserve the original graph: seven vertices per group, two internal
// edges per vertex, and the single bridge 0-0 -> 1-3.
export function mountWeakTies3D(): () => void {
  const host = document.getElementById('weak-ties-graph');
  const slide = host?.closest('section');
  if (!host || !slide) return () => {};
  const svg = host.querySelector('svg');
  if (!svg) return () => {};
  let renderer: THREE.WebGLRenderer | undefined;
  try { renderer = new THREE.WebGLRenderer({alpha:true, antialias:true}); }
  catch { return () => {}; }
  const r = renderer;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, .1, 100);
  const graph = new THREE.Group(); scene.add(graph);
  // Studio lighting: readable dark optical surfaces, cool key and violet rim.
  scene.add(new THREE.AmbientLight(0xd9eaff, 1.05));
  const key = new THREE.DirectionalLight(0xeaf8ff, 2.7);
  key.position.set(-3,5,8); scene.add(key);
  const fill = new THREE.DirectionalLight(0x7dd3fc, 1.15);
  fill.position.set(-5,-2,2); scene.add(fill);
  const rimLight = new THREE.DirectionalLight(0xc4b5fd, 2.1);
  rimLight.position.set(4,3,-5); scene.add(rimLight);
  const colors = [0x67d8ff, 0xb39aff];
  const points: THREE.Vector3[][] = [];
  const nodes: THREE.Group[] = [];
  const edges: THREE.Mesh[] = [];
  const routes: [THREE.Vector3, THREE.Vector3][] = [];
  const sphere = new THREE.SphereGeometry(.225, 40, 28);
  const cageSource = new THREE.IcosahedronGeometry(.247, 0);
  const cageGeometry = new THREE.EdgesGeometry(cageSource);
  cageSource.dispose();

  function opticalRim(color: number) {
    return new THREE.ShaderMaterial({
      transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
      uniforms:{tint:{value:new THREE.Color(color)}},
      vertexShader:`varying vec3 n; varying vec3 v;
        void main(){vec4 p=modelViewMatrix*vec4(position,1.);
        n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}`,
      fragmentShader:`uniform vec3 tint; varying vec3 n; varying vec3 v;
        void main(){float f=pow(1.-clamp(dot(normalize(n),normalize(v)),0.,1.),2.4);
        gl_FragColor=vec4(tint,f*.66);}`
    });
  }
  function fiber(a: THREE.Vector3, b: THREE.Vector3, radius: number, material: THREE.MeshBasicMaterial) {
    return new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(a,b),1,radius,8,false),material);
  }
  for(let g=0;g<2;g++) {
    const p: THREE.Vector3[] = []; points.push(p);
    const color=colors[g]!;
    const surface=new THREE.MeshPhysicalMaterial({
      color:g===0?0x15506b:0x44346c, metalness:.18, roughness:.30,
      clearcoat:.95, clearcoatRoughness:.19, emissive:color, emissiveIntensity:.15
    });
    const rim=opticalRim(color);
    const cageMaterial=new THREE.LineBasicMaterial({color,transparent:true,opacity:.55,depthWrite:false});
    const fiberMaterial=new THREE.MeshBasicMaterial({color,transparent:true,opacity:.82,depthWrite:false});
    const haloMaterial=new THREE.MeshBasicMaterial({color,transparent:true,opacity:.16,
      depthWrite:false,blending:THREE.AdditiveBlending});
    for(let i=0;i<7;i++) {
      const a=i*Math.PI*2/7;
      // Original graph coordinates and topology, unchanged.
      const v=new THREE.Vector3((g===0?-1.65:1.65)+Math.cos(a)*1.05, Math.sin(a)*1.05, Math.sin(a*2)*.85);
      p.push(v);
      const node=new THREE.Group(); node.position.copy(v); graph.add(node); nodes.push(node);
      node.add(new THREE.Mesh(sphere,surface));
      const shell=new THREE.Mesh(sphere,rim); shell.scale.setScalar(1.035); node.add(shell);
      const cage=new THREE.LineSegments(cageGeometry,cageMaterial);
      cage.rotation.set(.35+i*.23,a,.2); node.add(cage);
    }
    for(let i=0;i<7;i++) for(const step of [1,2]) {
      const q=p[(i+step)%7]!;
      const e=fiber(p[i]!,q,.017,fiberMaterial);
      e.add(fiber(p[i]!,q,.040,haloMaterial));
      graph.add(e); edges.push(e); routes.push([p[i]!,q]);
    }
  }
  const a=points[0]![0]!, b=points[1]![3]!;
  // A real dashed tube, not a platform-dependent one-pixel dashed line.
  const bridge=new THREE.Group(); graph.add(bridge);
  const bridgeMaterial=new THREE.MeshBasicMaterial({color:0xffcf62,transparent:true,opacity:.9,depthWrite:false});
  const length=a.distanceTo(b);
  const dashCount=Math.max(1,Math.ceil(length/.18));
  for(let i=0;i<dashCount;i++) {
    const from=a.clone().lerp(b,i/dashCount);
    const to=a.clone().lerp(b,(i+.64)/dashCount);
    bridge.add(fiber(from,to,.020,bridgeMaterial));
  }
  const bridgeGlow=fiber(a,b,.046,new THREE.MeshBasicMaterial({color:0xffb52e,
    transparent:true,opacity:.17,depthWrite:false,blending:THREE.AdditiveBlending}));
  graph.add(bridgeGlow);
  const pulseMaterial=new THREE.MeshBasicMaterial({color:0xffefb1,transparent:true,depthWrite:false});
  const pulse=new THREE.Mesh(new THREE.SphereGeometry(.075,20,14),pulseMaterial);
  const pulseHaloMaterial=new THREE.MeshBasicMaterial({color:0xffbf42,transparent:true,
    opacity:.23,depthWrite:false,blending:THREE.AdditiveBlending});
  const pulseHalo=new THREE.Mesh(new THREE.SphereGeometry(.125,20,14),pulseHaloMaterial);
  pulse.add(pulseHalo); graph.add(pulse);
  const trailGeometry=new THREE.SphereGeometry(.067,16,12);
  const trail=Array.from({length:9},(_,i)=>{
    const m=new THREE.Mesh(trailGeometry,new THREE.MeshBasicMaterial({color:0xffbd35,
      transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));
    m.scale.setScalar(1-i/11); graph.add(m); return m;
  });
  const layer=document.createElement('div'); layer.style.cssText='position:absolute;inset:0;pointer-events:none;display:none'; layer.setAttribute('aria-hidden','true');
  r.domElement.style.cssText='width:100%;height:100%;display:block'; layer.append(r.domElement);
  for(const [text,left,top,color] of [['Социальный круг 1','25%','88%','#38bdf8'],['Социальный круг 2','75%','88%','#a78bfa'],['Слабая связь','50%','19%','#fbbf24']]) {
    const label=document.createElement('span'); label.textContent=text!; label.style.cssText=`position:absolute;left:${left};top:${top};transform:translate(-50%,-50%);white-space:nowrap;font-size:16px;font-weight:600;line-height:1.2;text-shadow:0 1px 4px #080e19;color:${color}`; layer.append(label);
  }
  host.append(layer); r.setPixelRatio(Math.min(devicePixelRatio*1.5,2));
  let frame=0, start=0, active=false, failed=false;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function resize(){
    const w=host!.clientWidth,h=host!.clientHeight;if(!w||!h)return;
    camera.aspect=w/h;
    // Stable framing across the full range of rotation, without per-frame zoom.
    const tangent=Math.tan(THREE.MathUtils.degToRad(camera.fov*.5));
    let distance=Math.max(6.55,10.7/camera.aspect);
    const euler=new THREE.Euler(); const projected=new THREE.Vector3();
    const radius=.26;
    for(const x of [-.14,0,.14]) for(const y of [-.34,0,.34]) {
      euler.set(x,y,0);
      for(const group of points) for(const point of group) {
        projected.copy(point).applyEuler(euler);
        distance=Math.max(distance,projected.z+radius+Math.max(
          (Math.abs(projected.x)+radius)/(tangent*camera.aspect*.91),
          (Math.abs(projected.y)+radius)/(tangent*.64)
        ));
      }
    }
    camera.position.set(0,0,distance);camera.lookAt(0,0,0);
    camera.updateProjectionMatrix();r.setSize(w,h,false);
  }
  function stop(){cancelAnimationFrame(frame);frame=0;active=false;layer.style.display='none';svg!.style.visibility='';}
  function draw(now:number){
    if(!active)return;
    const t=reduced.matches?10:(now-start)/1000;
    graph.rotation.y=reduced.matches?0:Math.sin(t*.45)*.34;
    graph.rotation.x=reduced.matches?0:Math.sin(t*.34)*.14;
    nodes.forEach((n,i)=>{
      const p=Math.max(0,Math.min(1,(t-i*.055)*3));
      n.scale.setScalar(Math.max(.001,1-Math.pow(1-p,3)));
    });
    edges.forEach((e,i)=>e.visible=t>.25+i*.035);
    bridge.visible=t>1.4;bridgeGlow.visible=bridge.visible;
    pulse.visible=t>1.7&&!reduced.matches;
    // Preserve the original six-second cycle exactly:
    // 0–2s: 14 rapid local routes; 2–4s: one slow bridge;
    // 4–6s: 14 rapid local routes in the second circle.
    const phase=(Math.max(0,t-1.7))%6;
    const crossing=phase>=2&&phase<4;
    const route=phase<2?routes[Math.min(13,Math.floor(phase*7))]!:
      crossing?[a,b] as const:routes[14+Math.min(13,Math.floor((phase-4)*7))]!;
    const progress=crossing?(phase-2)/2:(phase*7)%1;
    const envelope=THREE.MathUtils.smoothstep(progress,0,.09)*
      (1-THREE.MathUtils.smoothstep(progress,.91,1));
    pulse.position.lerpVectors(route[0],route[1],progress);
    pulseMaterial.opacity=.48+.52*envelope;
    pulseHaloMaterial.opacity=.24*envelope;
    pulse.scale.setScalar(crossing?1.13:1);
    trail.forEach((m,i)=>{
      const u=progress-(i+1)*.045;
      m.visible=pulse.visible&&u>0;
      m.position.lerpVectors(route[0],route[1],Math.max(0,u));
      m.material.opacity=(1-i/10)*.77*envelope;
    });
    adaptResolution(r);r.render(scene,camera);
    if(!reduced.matches)frame=requestAnimationFrame(draw);
  }
  function sync(){const on=slide!.classList.contains('present')&&!document.hidden&&!failed;if(!on){stop();return;}if(active)return;active=true;start=performance.now();resize();layer.style.display='block';try{draw(start);svg!.style.visibility='hidden';}catch{failed=true;stop();}}
  const observer=new MutationObserver(sync);observer.observe(slide,{attributes:true,attributeFilter:['class']});
  const ro=new ResizeObserver(()=>{if(active){resize();if(reduced.matches)draw(performance.now());}});ro.observe(host);
  const lost=(e:Event)=>{e.preventDefault();failed=true;stop();};r.domElement.addEventListener('webglcontextlost',lost);document.addEventListener('visibilitychange',sync);sync();
  return ()=>{stop();observer.disconnect();ro.disconnect();document.removeEventListener('visibilitychange',sync);r.domElement.removeEventListener('webglcontextlost',lost);const geometries=new Set<THREE.BufferGeometry>();const materials=new Set<THREE.Material>();scene.traverse(o=>{if(o instanceof THREE.Mesh||o instanceof THREE.Line){geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);}});geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());r.dispose();r.forceContextLoss();layer.remove();};
}
