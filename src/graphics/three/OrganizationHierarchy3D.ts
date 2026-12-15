import { adaptResolution } from './AdaptiveResolution';
import * as THREE from 'three';

export function mountOrganizationHierarchy3D(): () => void {
  const host = document.getElementById('organization-hierarchy');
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
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({alpha:true,antialias:true}); } catch { failed=true; return; }
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38,1,.1,100);
    const root = new THREE.Group(); scene.add(root);
    const mint = 0x2dd4bf;
    renderer.setPixelRatio(Math.min(devicePixelRatio*1.5,2));
    renderer.setClearColor(0,0);
    renderer.domElement.style.cssText='display:block;width:100%;height:100%';
    panel.append(renderer.domElement);
    scene.add(new THREE.AmbientLight(0x9deee9,1.6));
    const light=new THREE.DirectionalLight(0x8affee,3);light.position.set(-3,5,7);scene.add(light);
    const rim=new THREE.DirectionalLight(0x38bdf8,2);rim.position.set(4,-2,-5);scene.add(rim);
    const points=[new THREE.Vector3(0,1.65,-.35),new THREE.Vector3(-2,.15,.15),new THREE.Vector3(2,.15,.15),...[-3,-1,1,3].map((x,i)=>new THREE.Vector3(x,-1.45,i%2?.4:-.25))];
    const names=['Руководитель','Отдел A','Отдел B','Группа 1','Группа 2','Группа 3','Группа 4'];
    const edges=[[0,1],[0,2],[1,3],[1,4],[2,5],[2,6]];
    const blocks: THREE.Group[]=[];const labels: HTMLSpanElement[]=[];
    const glow=new THREE.MeshBasicMaterial({color:mint,transparent:true,opacity:.13,depthWrite:false,blending:THREE.AdditiveBlending});
    const bright=new THREE.MeshBasicMaterial({color:0x8affee});
    const body=new THREE.MeshStandardMaterial({color:0x123c42,metalness:.65,roughness:.27,emissive:0x06433e,emissiveIntensity:.65});
    const edgeMat=new THREE.LineBasicMaterial({color:0x67ffeb,transparent:true,opacity:.9});
    points.forEach((p,i)=>{
      const g=new THREE.Group();g.position.copy(p);root.add(g);blocks.push(g);
      const w=i===0?2.05:i<3?1.65:1.4;
      const geo=new THREE.BoxGeometry(w,.52,.7);
      g.add(new THREE.Mesh(geo,body));g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo),edgeMat));
      for(const y of [-.34,.34]){const plate=new THREE.Mesh(new THREE.BoxGeometry(w+.13,.055,.83),bright);plate.position.y=y;g.add(plate);}
      const shell=new THREE.Mesh(new THREE.BoxGeometry(w+.22,.77,.92),glow);g.add(shell);
      const label=document.createElement('span');label.textContent=names[i]!;label.style.cssText='position:absolute;transform:translate(-50%,-50%);font:700 17px/1.1 system-ui;color:#f0fdfa;white-space:nowrap;text-shadow:0 2px 5px #000,0 0 5px #000';panel.append(label);labels.push(label);
    });
    const links: THREE.Group[]=[];const streams: THREE.Mesh[][]=[];const curves: THREE.LineCurve3[]=[];
    const pulseGeo=new THREE.SphereGeometry(.085,16,12);
    edges.forEach(([a,b])=>{
      const curve=new THREE.LineCurve3(points[a!]!,points[b!]!);curves.push(curve);
      const link=new THREE.Group();root.add(link);links.push(link);
      link.add(new THREE.Mesh(new THREE.TubeGeometry(curve,12,.045,10,false),bright));
      link.add(new THREE.Mesh(new THREE.TubeGeometry(curve,12,.105,10,false),glow));
      const stream:THREE.Mesh[]=[];for(let j=0;j<5;j++){const m=new THREE.Mesh(pulseGeo,new THREE.MeshBasicMaterial({color:0x99fff1,transparent:true,opacity:1-j*.17}));m.scale.setScalar(1.5-j*.22);root.add(m);stream.push(m);}streams.push(stream);
    });
    let frame=0;let width=0,height=0;const begin=performance.now();
    function draw(now:number){
      const w=panel.clientWidth,h=panel.clientHeight;if(!w||!h)return;
      if(w!==width||h!==height){width=w;height=h;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
      const t=reduced.matches?5:(now-begin)/1000;
      camera.position.set(reduced.matches?1.1:1.1+Math.sin(t*.55)*1.4,1.25,Math.max(8.4,12.5/camera.aspect));camera.lookAt(0,0,0);
      blocks.forEach((g,i)=>{const delay=i===0?0:i<3?.65:1.3;const f=Math.min(1,Math.max(0,(t-delay)*2));g.scale.setScalar(Math.max(.001,1-Math.pow(1-f,3)));labels[i]!.style.opacity=f>.6?'1':'0';});
      links.forEach((g,i)=>{g.visible=t>(i<2?.65:1.3);});
      streams.forEach((s,i)=>s.forEach((m,j)=>{const f=((t*.65+(i<2?.0:.55))%1)-j*.045;m.visible=!reduced.matches&&t>2&&f>=0;m.position.copy(curves[i]!.getPoint(Math.max(0,f)));}));
      adaptResolution(renderer);renderer.render(scene,camera);
      blocks.forEach((g,i)=>{const p=g.getWorldPosition(new THREE.Vector3());p.z+=.48;p.project(camera);labels[i]!.style.left=`${(p.x+1)*50}%`;labels[i]!.style.top=`${(1-p.y)*50}%`;});
    }
    function tick(now:number){try{draw(now);if(!reduced.matches)frame=requestAnimationFrame(tick);}catch(e){console.warn('[Organization3D]',e);failed=true;stop();}}
    const lost=(e:Event)=>{e.preventDefault();failed=true;stop();};
    renderer.domElement.addEventListener('webglcontextlost',lost);
    const resize=new ResizeObserver(()=>{if(reduced.matches)tick(performance.now());});resize.observe(panel);
    cleanup=()=>{cancelAnimationFrame(frame);resize.disconnect();renderer.domElement.removeEventListener('webglcontextlost',lost);const gs=new Set<THREE.BufferGeometry>(),ms=new Set<THREE.Material>();scene.traverse(o=>{if(o instanceof THREE.Mesh||o instanceof THREE.LineSegments){gs.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])ms.add(m);}});gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());renderer.dispose();renderer.forceContextLoss();};
    panel.style.display='block';svg!.style.visibility='hidden';tick(begin);
  }
  function sync(){if(!slide!.classList.contains('present')||document.hidden||failed){stop();return;}if(!cleanup)start();}
  const observer=new MutationObserver(sync);observer.observe(slide,{attributes:true,attributeFilter:['class']});document.addEventListener('visibilitychange',sync);sync();
  return ()=>{observer.disconnect();document.removeEventListener('visibilitychange',sync);stop();panel.remove();host.style.position=oldPosition;};
}
