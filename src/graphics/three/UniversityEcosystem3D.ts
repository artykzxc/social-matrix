import { adaptResolution } from './AdaptiveResolution';
import * as THREE from 'three';

export function mountUniversityEcosystem3D(): () => void {
  const host = document.getElementById('university-network');
  const slide = host?.closest('section');
  const svg = host?.querySelector('svg');
  if (!host || !slide || !svg) return () => {};
  const panel = document.createElement('div');
  panel.style.cssText = 'position:absolute;inset:0;display:none;overflow:hidden;pointer-events:none';
  const oldPosition = host.style.position;
  if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
  host.append(panel);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let cleanup: (() => void) | null = null;
  let failed = false;
  function stop() { cleanup?.(); cleanup = null; panel.replaceChildren(); panel.style.display='none'; svg!.style.visibility=''; }
  function start() {
    const renderer = new THREE.WebGLRenderer({alpha:true,antialias:true});
    const scene = new THREE.Scene();
    let frame=0;
    let resize: ResizeObserver | undefined;
    const lost = (e:Event) => { e.preventDefault(); failed=true; stop(); };
    cleanup=()=>{cancelAnimationFrame(frame);resize?.disconnect();renderer.domElement.removeEventListener('webglcontextlost',lost);const gs=new Set<THREE.BufferGeometry>(),ms=new Set<THREE.Material>();scene.traverse(o=>{if(o instanceof THREE.Mesh||o instanceof THREE.LineSegments){gs.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])ms.add(m);}});gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());renderer.dispose();renderer.forceContextLoss();};
    const camera = new THREE.PerspectiveCamera(36,1,.1,100);
    renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setClearColor(0,0);
    renderer.domElement.style.cssText='display:block;width:100%;height:100%';panel.append(renderer.domElement);
    scene.add(new THREE.AmbientLight(0xb9e8ff,1.7));
    const light=new THREE.DirectionalLight(0xffffff,3);light.position.set(-4,6,8);scene.add(light);
    const rim=new THREE.DirectionalLight(0x38bdf8,2);rim.position.set(4,-2,-5);scene.add(rim);
    const colors=[0x2dd4bf,0x38bdf8,0xa78bfa,0xfbbf24];
    const names=['Администрация','Факультеты','Преподаватели','Студенты'];
    const points=[new THREE.Vector3(-2.8,1.48,-.25),new THREE.Vector3(2.8,1.48,.25),new THREE.Vector3(-2.8,-1.45,.35),new THREE.Vector3(2.8,-1.45,-.25)];
    const core=new THREE.Group();scene.add(core);
    const sphere=new THREE.SphereGeometry(1,32,24);
    const material=(c:number)=>new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:.32,metalness:.45,roughness:.25});
    const halo=(c:number)=>new THREE.ShaderMaterial({uniforms:{tint:{value:new THREE.Color(c)}},vertexShader:'varying vec3 n; varying vec3 v; void main(){vec4 p=modelViewMatrix*vec4(position,1.0); n=normalize(normalMatrix*normal); v=normalize(-p.xyz); gl_Position=projectionMatrix*p;}',fragmentShader:'uniform vec3 tint; varying vec3 n; varying vec3 v; void main(){float f=pow(1.0-abs(dot(normalize(n),normalize(v))),2.5);gl_FragColor=vec4(tint,f*0.65);}',transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
    const center=new THREE.Mesh(new THREE.IcosahedronGeometry(.72,2),material(colors[0]!));core.add(center);
    const shell=new THREE.Mesh(sphere,halo(colors[0]!));shell.scale.setScalar(.94);core.add(shell);
    const rings:THREE.Mesh[]=[];
    for(let i=0;i<3;i++){const ring=new THREE.Mesh(new THREE.TorusGeometry(1.03+i*.14,.023,10,80),new THREE.MeshBasicMaterial({color:i===1?0x99f6e4:0x2dd4bf,transparent:true,opacity:.8}));core.add(ring);rings.push(ring);}
    const groups:THREE.Group[]=[];const labels:HTMLSpanElement[]=[];
    function label(name:string){const l=document.createElement('span');l.textContent=name;l.style.cssText='position:absolute;transform:translate(-50%,-50%);font:700 19px/1.1 system-ui;color:#f0fdfa;white-space:nowrap;text-shadow:0 2px 5px #000,0 0 6px #000';panel.append(l);return l;}
    const centerLabel=label('Университет');
    const curves:THREE.LineCurve3[]=[];const channels:THREE.Group[]=[];const streams:THREE.Mesh[][]=[];
    points.forEach((p,i)=>{
      const c=colors[i]!;const g=new THREE.Group();g.position.copy(p);scene.add(g);groups.push(g);labels.push(label(names[i]!));
      const mat=material(c);const bright=new THREE.MeshBasicMaterial({color:c});
      const platform=new THREE.Mesh(new THREE.TorusGeometry(.73,.025,10,64),bright);platform.rotation.x=Math.PI/2;platform.position.y=-.46;g.add(platform);
      const base=new THREE.Mesh(new THREE.CylinderGeometry(.69,.77,.09,48),new THREE.MeshStandardMaterial({color:0x10242e,metalness:.7,roughness:.3}));base.position.y=-.48;g.add(base);
      if(i<2){for(let j=0;j<3;j++){const h=i===0?.35+j*.19:.55;const m=new THREE.Mesh(new THREE.BoxGeometry(.32,h,.46),mat);m.position.set((j-1)*.39,-.4+h/2,(j%2)*.18);g.add(m);const edges=new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry),new THREE.LineBasicMaterial({color:c}));m.add(edges);}}
      else {const n=i===2?5:7;const positions=Array.from({length:n},(_,j)=>new THREE.Vector3(.48*Math.cos(j*2*Math.PI/n),.23*Math.sin(j*2*Math.PI/n)+.03,.48*Math.sin(j*2*Math.PI/n)));positions.forEach((v,j)=>{const m=new THREE.Mesh(sphere,mat);m.position.copy(v);m.scale.setScalar(.13);g.add(m);const curve=new THREE.LineCurve3(v,positions[(j+1)%n]!);g.add(new THREE.Mesh(new THREE.TubeGeometry(curve,6,.022,6,false),bright));});}
      const aura=new THREE.Mesh(sphere,halo(c));aura.scale.setScalar(.82);g.add(aura);
      const curve=new THREE.LineCurve3(new THREE.Vector3(),p);curves.push(curve);const channel=new THREE.Group();scene.add(channel);channels.push(channel);
      channel.add(new THREE.Mesh(new THREE.TubeGeometry(curve,16,.035,8,false),bright));channel.add(new THREE.Mesh(new THREE.TubeGeometry(curve,16,.10,8,false),new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.13,depthWrite:false,blending:THREE.AdditiveBlending})));
      const trail:THREE.Mesh[]=[];for(let j=0;j<2;j++)for(let k=0;k<5;k++){const m=new THREE.Mesh(sphere,new THREE.MeshBasicMaterial({color:k===0?0xffffff:c,transparent:true,opacity:1-k*.17}));m.scale.setScalar(.085-k*.012);scene.add(m);trail.push(m);}streams.push(trail);
    });
    let width=0,height=0;const begin=performance.now();const projected=new THREE.Vector3();
    function place(l:HTMLElement,p:THREE.Vector3){projected.copy(p).project(camera);l.style.left=`${(projected.x+1)*50}%`;l.style.top=`${(1-projected.y)*50}%`;}
    function draw(now:number){const w=panel.clientWidth,h=panel.clientHeight;if(!w||!h)return;if(w!==width||h!==height){width=w;height=h;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}const t=reduced.matches?6:(now-begin)/1000;camera.position.set(Math.sin(t*.48)*1.05,.55+Math.cos(t*.4)*.22,Math.max(8.7,13.5/camera.aspect));camera.lookAt(0,0,0);core.scale.setScalar(Math.max(.001,Math.min(1,t*2)));center.rotation.y=t*.45;rings.forEach((r,i)=>{r.rotation.set(.6+i*.65,t*.35+i*.8,t*.23+i);});groups.forEach((g,i)=>{const f=Math.max(0,Math.min(1,(t-.4-i*.24)*2));g.scale.setScalar(Math.max(.001,1-Math.pow(1-f,3)));g.rotation.y=t*(i%2?.45:-.38);channels[i]!.visible=f>.5;labels[i]!.style.opacity=f>.8?'1':'0';place(labels[i]!,points[i]!.clone().add(new THREE.Vector3(0,-.83,0)));});streams.forEach((s,i)=>s.forEach((m,j)=>{const k=j%5;const f=((t*.55+i*.16+(j>=5?.5:0))%1)-k*.035;m.visible=!reduced.matches&&t>2&&f>=0;m.position.copy(curves[i]!.getPoint(j>=5?1-Math.max(0,f):Math.max(0,f)));}));place(centerLabel,new THREE.Vector3(0,0,.95));adaptResolution(renderer);renderer.render(scene,camera);}
    function tick(now:number){try{draw(now);if(!reduced.matches)frame=requestAnimationFrame(tick);}catch(e){console.warn('[University3D]',e);failed=true;stop();}}
    renderer.domElement.addEventListener('webglcontextlost',lost);resize=new ResizeObserver(()=>{if(reduced.matches)tick(performance.now());});resize.observe(panel);panel.style.display='block';svg!.style.visibility='hidden';tick(begin);
  }
  function sync(){if(!slide!.classList.contains('present')||document.hidden||failed){stop();return;}if(!cleanup){try{start();}catch(e){console.warn('[University3D]',e);failed=true;stop();}}}
  const observer=new MutationObserver(sync);observer.observe(slide,{attributes:true,attributeFilter:['class']});document.addEventListener('visibilitychange',sync);sync();
  return ()=>{observer.disconnect();document.removeEventListener('visibilitychange',sync);stop();panel.remove();host.style.position=oldPosition;};
}
