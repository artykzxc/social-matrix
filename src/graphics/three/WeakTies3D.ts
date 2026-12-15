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
  scene.add(new THREE.AmbientLight(0xffffff, 1.8));
  const light = new THREE.DirectionalLight(0xffffff, 3); light.position.set(-3,5,8); scene.add(light);
  const colors = [0x38bdf8, 0x8b5cf6];
  const points: THREE.Vector3[][] = [];
  const nodes: THREE.Mesh[] = [];
  const edges: THREE.Mesh[] = [];
  const routes: [THREE.Vector3, THREE.Vector3][] = [];
  function tube(a: THREE.Vector3,b: THREE.Vector3,radius:number,color:number,opacity=1){return new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(a,b),1,radius,8,false),new THREE.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false}));}
  function hologram(color:number){return new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{tint:{value:new THREE.Color(color)}},vertexShader:`varying vec3 n; varying vec3 v; void main(){vec4 p=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}`,fragmentShader:`uniform vec3 tint; varying vec3 n; varying vec3 v; void main(){float f=pow(1.-abs(dot(normalize(n),normalize(v))),2.);gl_FragColor=vec4(tint*(.25+1.5*f)+vec3(.12)*pow(max(dot(normalize(n),normalize(vec3(-.5,.8,1.))),0.),8.),.22+.72*f);}`});}
  const sphere = new THREE.SphereGeometry(.21, 40, 28);
  for(let g=0;g<2;g++) {
    const p: THREE.Vector3[] = []; points.push(p);
    const material = hologram(colors[g]!);
    for(let i=0;i<7;i++) {
      const a=i*Math.PI*2/7;
      const v=new THREE.Vector3((g===0?-1.65:1.65)+Math.cos(a)*1.05, Math.sin(a)*1.05, Math.sin(a*2)*.85);
      p.push(v); const m=new THREE.Mesh(sphere,material); m.position.copy(v); graph.add(m); nodes.push(m); const core=new THREE.Mesh(new THREE.IcosahedronGeometry(.105,1),new THREE.MeshBasicMaterial({color:colors[g]})); m.add(core); const ring=new THREE.Mesh(new THREE.TorusGeometry(.27,.012,8,48),new THREE.MeshBasicMaterial({color:colors[g],transparent:true,opacity:.65})); ring.rotation.set(.8,a,0);m.add(ring);
    }
    for(let i=0;i<7;i++) for(const step of [1,2]) {
      const q=p[(i+step)%7]!; const e=tube(p[i]!,q,.022,colors[g]!,.78); e.add(tube(p[i]!,q,.052,colors[g]!,.12)); graph.add(e); edges.push(e); routes.push([p[i]!,q]);
    }
  }
  const a=points[0]![0]!, b=points[1]![3]!;
  const bridge=new THREE.Line(new THREE.BufferGeometry().setFromPoints([a,b]),new THREE.LineDashedMaterial({color:0xfbbf24,dashSize:.13,gapSize:.07})); bridge.computeLineDistances(); graph.add(bridge); const bridgeGlow=tube(a,b,.065,0xfbbf24,.18);graph.add(bridgeGlow);
  const pulse=new THREE.Mesh(new THREE.SphereGeometry(.085,16,12),new THREE.MeshBasicMaterial({color:0xffdf78})); graph.add(pulse); const trail=Array.from({length:9},(_,i)=>{const m=new THREE.Mesh(new THREE.SphereGeometry(.085*(1-i/11),16,12),new THREE.MeshBasicMaterial({color:0xffbd35,transparent:true,opacity:1-i/10,depthWrite:false}));graph.add(m);return m;});
  const layer=document.createElement('div'); layer.style.cssText='position:absolute;inset:0;pointer-events:none;display:none'; layer.setAttribute('aria-hidden','true');
  r.domElement.style.cssText='width:100%;height:100%;display:block'; layer.append(r.domElement);
  for(const [text,left,top,color] of [['Социальный круг 1','25%','88%','#38bdf8'],['Социальный круг 2','75%','88%','#a78bfa'],['Слабая связь','50%','19%','#fbbf24']]) {
    const label=document.createElement('span'); label.textContent=text!; label.style.cssText=`position:absolute;left:${left};top:${top};transform:translate(-50%,-50%);white-space:nowrap;font-size:14px;color:${color}`; layer.append(label);
  }
  host.append(layer); r.setPixelRatio(Math.min(devicePixelRatio*1.5,2));
  let frame=0, start=0, active=false, failed=false;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function resize(){const w=host!.clientWidth,h=host!.clientHeight;if(!w||!h)return;camera.aspect=w/h;camera.position.set(0,0,Math.max(6.8,11/camera.aspect));camera.lookAt(0,0,0);camera.updateProjectionMatrix();r.setSize(w,h,false);}
  function stop(){cancelAnimationFrame(frame);frame=0;active=false;layer.style.display='none';svg!.style.visibility='';}
  function draw(now:number){if(!active)return;const t=reduced.matches?10:(now-start)/1000;graph.rotation.y=reduced.matches?0:Math.sin(t*.55)*.48;graph.rotation.x=reduced.matches?0:Math.sin(t*.4)*.19;nodes.forEach((n,i)=>n.scale.setScalar(Math.max(.001,Math.min(1,(t-i*.055)*3))));edges.forEach((e,i)=>e.visible=t>.25+i*.035);bridge.visible=t>1.4;bridgeGlow.visible=bridge.visible;pulse.visible=t>1.7&&!reduced.matches;const phase=((Math.max(0,t-1.7))%6); const route=phase<2?routes[Math.min(13,Math.floor(phase*7))]!:phase<4?[a,b] as const:routes[14+Math.min(13,Math.floor((phase-4)*7))]!; const progress=phase>=2&&phase<4?(phase-2)/2:(phase*7)%1; pulse.position.lerpVectors(route[0],route[1],progress); trail.forEach((m,i)=>{m.visible=pulse.visible&&progress>i*.045;m.position.lerpVectors(route[0],route[1],Math.max(0,progress-i*.045));});adaptResolution(r);r.render(scene,camera);if(!reduced.matches)frame=requestAnimationFrame(draw);}
  function sync(){const on=slide!.classList.contains('present')&&!document.hidden&&!failed;if(!on){stop();return;}if(active)return;active=true;start=performance.now();resize();layer.style.display='block';try{draw(start);svg!.style.visibility='hidden';}catch{failed=true;stop();}}
  const observer=new MutationObserver(sync);observer.observe(slide,{attributes:true,attributeFilter:['class']});
  const ro=new ResizeObserver(()=>{if(active){resize();if(reduced.matches)draw(performance.now());}});ro.observe(host);
  const lost=(e:Event)=>{e.preventDefault();failed=true;stop();};r.domElement.addEventListener('webglcontextlost',lost);document.addEventListener('visibilitychange',sync);sync();
  return ()=>{stop();observer.disconnect();ro.disconnect();document.removeEventListener('visibilitychange',sync);r.domElement.removeEventListener('webglcontextlost',lost);const geometries=new Set<THREE.BufferGeometry>();const materials=new Set<THREE.Material>();scene.traverse(o=>{if(o instanceof THREE.Mesh||o instanceof THREE.Line){geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);}});geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());r.dispose();r.forceContextLoss();layer.remove();};
}
