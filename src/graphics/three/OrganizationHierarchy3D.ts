import { adaptResolution } from './AdaptiveResolution';
import * as THREE from 'three';

// Organization Architecture 2.0 — seven modules, six directed channels.
const NAMES = ['Руководитель', 'Отдел A', 'Отдел B', 'Группа 1', 'Группа 2', 'Группа 3', 'Группа 4'];
const EDGES = [[0,1],[0,2],[1,3],[1,4],[2,5],[2,6]] as const;
const SIZES = NAMES.map((_,i) => ({w:i===0?2.45:i<3?1.96:1.66,h:i===0?.76:i<3?.68:.64}));
const COLORS = [0x9affed,0x52e5cf,0x38cbbd];
const level = (i:number) => i===0?0:i<3?1:2;

function rounded(w:number,h:number,r:number):THREE.Shape {
  const x=-w/2,y=-h/2,s=new THREE.Shape();
  s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);
  s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);
  s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);s.closePath();return s;
}
function outline(shape:THREE.Shape,z:number,color:number,opacity:number) {
  const pts=shape.getPoints(8).map(p=>new THREE.Vector3(p.x,p.y,z));
  return new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.LineBasicMaterial({color,transparent:true,opacity}));
}
function makeModule(i:number):THREE.Group {
  const g=new THREE.Group(),{w,h}=SIZES[i]!,color=COLORS[level(i)]!;
  const shape=rounded(w,h,.105);
  const housing=new THREE.ExtrudeGeometry(shape,{depth:.28,bevelEnabled:true,
    bevelThickness:.035,bevelSize:.035,bevelSegments:3,curveSegments:8,steps:1});
  housing.translate(0,0,-.14);
  g.add(new THREE.Mesh(housing,new THREE.MeshPhysicalMaterial({color:0x16433f,
    metalness:.30,roughness:.30,clearcoat:.9,clearcoatRoughness:.24,
    emissive:0x063a35,emissiveIntensity:.40})));
  const face=rounded(w-.13,h-.13,.065);
  const plate=new THREE.Mesh(new THREE.ShapeGeometry(face,8),new THREE.MeshBasicMaterial({color:0x102e35}));
  plate.position.z=.181;g.add(plate);
  g.add(outline(shape,.18,color,.95),outline(face,.19,color,.36),outline(shape,-.18,0x258e89,.58));
  // Layered face accents, leaving the central label area clear.
  const railMat=new THREE.MeshBasicMaterial({color,transparent:true,opacity:.78});
  const rail=new THREE.Mesh(new THREE.BoxGeometry(w*(i===0?.72:.57),.022,.014),railMat);
  rail.position.set(0,-h/2+.09,.203);g.add(rail);
  const topRail=new THREE.Mesh(new THREE.BoxGeometry(w*.38,.018,.014),railMat);
  topRail.position.set(0,h/2-.09,.203);g.add(topRail);
  const dotGeo=new THREE.SphereGeometry(.027,10,8);
  for(const x of [-1,1]) {
    const dot=new THREE.Mesh(dotGeo,railMat);dot.position.set(x*(w/2-.13),-h/2+.10,.21);g.add(dot);
  }
  const halo=new THREE.Mesh(new THREE.PlaneGeometry(w+.5,h+.48),new THREE.ShaderMaterial({
    uniforms:{tint:{value:new THREE.Color(color)}},
    vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 vUv;uniform vec3 tint;void main(){vec2 p=abs(vUv-.5)*2.;float a=pow(max(0.,1.-length(p)),2.);gl_FragColor=vec4(tint,a*.19);}`,
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
  halo.position.z=-.22;g.add(halo);return g;
}
function route(a:THREE.Vector3,b:THREE.Vector3,parent:number,child:number) {
  const sign=b.x<a.x?-1:1;
  const from=new THREE.Vector3(a.x+sign*SIZES[parent]!.w*.23,a.y-SIZES[parent]!.h/2-.03,.015);
  const to=new THREE.Vector3(b.x,b.y+SIZES[child]!.h/2+.03,.015);
  const mid=(from.y+to.y)/2;
  const r=Math.min(.12,(from.y-to.y)/4,Math.abs(to.x-from.x)/4);
  const p1=new THREE.Vector3(from.x,mid+r,from.z),p2=new THREE.Vector3(from.x+sign*r,mid,from.z);
  const p3=new THREE.Vector3(to.x-sign*r,mid,to.z),p4=new THREE.Vector3(to.x,mid-r,to.z);
  const path=new THREE.CurvePath<THREE.Vector3>();
  path.add(new THREE.LineCurve3(from,p1));
  path.add(new THREE.QuadraticBezierCurve3(p1,new THREE.Vector3(from.x,mid,from.z),p2));
  path.add(new THREE.LineCurve3(p2,p3));
  path.add(new THREE.QuadraticBezierCurve3(p3,new THREE.Vector3(to.x,mid,to.z),p4));
  path.add(new THREE.LineCurve3(p4,to));return path;
}

export function mountOrganizationHierarchy3D():()=>void {
  const host=document.getElementById('organization-hierarchy');
  const slide=host?.closest('section'),svg=host?.querySelector('svg');
  if(!host||!slide||!svg)return ()=>{};
  const panel=document.createElement('div');
  panel.style.cssText='position:absolute;inset:0;display:none;overflow:hidden;pointer-events:none';
  panel.setAttribute('aria-hidden','true');
  const oldPosition=host.style.position,oldVisibility=svg.style.visibility;
  if(getComputedStyle(host).position==='static')host.style.position='relative';
  host.append(panel);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let cleanup:(()=>void)|null=null,failed=false;
  function stop(){const release=cleanup;cleanup=null;release?.();panel.replaceChildren();panel.style.display='none';svg!.style.visibility=oldVisibility;}
  function start(){
    let renderer:THREE.WebGLRenderer;
    try{renderer=new THREE.WebGLRenderer({alpha:true,antialias:true});}catch{failed=true;return;}
    const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(38,1,.1,100);
    const root=new THREE.Group();scene.add(root);
    let frame=0;let resize:ResizeObserver|undefined;
    const lost=(e:Event)=>{e.preventDefault();failed=true;stop();};
    function motionChanged(){cancelAnimationFrame(frame);frame=0;tick(performance.now());}
    cleanup=()=>{
      cancelAnimationFrame(frame);resize?.disconnect();reduced.removeEventListener('change',motionChanged);
      renderer.domElement.removeEventListener('webglcontextlost',lost);
      const gs=new Set<THREE.BufferGeometry>(),ms=new Set<THREE.Material>();
      scene.traverse(o=>{if(o instanceof THREE.Mesh||o instanceof THREE.Line){gs.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])ms.add(m);}});
      gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());renderer.dispose();renderer.forceContextLoss();
    };
    // Equal tier heights and symmetric spacing keep all seven labels distinct.
    const points=[new THREE.Vector3(0,1.65,0),new THREE.Vector3(-2.04,.10,0),new THREE.Vector3(2.04,.10,0),
      ...[-3.06,-1.02,1.02,3.06].map(x=>new THREE.Vector3(x,-1.45,0))];
    const blocks:THREE.Group[]=[],labels:HTMLSpanElement[]=[];
    const links:THREE.Group[]=[],streams:THREE.Mesh<THREE.SphereGeometry,THREE.MeshBasicMaterial>[][]=[];
    const curves:THREE.CurvePath<THREE.Vector3>[]=[];
    const begin=performance.now();let width=0,height=0;
    const labelCenter=new THREE.Vector3(),labelLeft=new THREE.Vector3(),labelRight=new THREE.Vector3();
    try{
      renderer.setPixelRatio(Math.min(devicePixelRatio*1.5,2));renderer.setClearColor(0,0);
      renderer.domElement.style.cssText='display:block;width:100%;height:100%';panel.append(renderer.domElement);
      scene.add(new THREE.HemisphereLight(0xc8fff5,0x152a43,1.65));
      for(const [x,y,z,c,intensity] of [[-4,5,6,0xffffff,2.4],[4,1,-5,0x2dd4bf,2.1],[3,-3,4,0x38bdf8,.65]]){
        const light=new THREE.DirectionalLight(c!,intensity!);light.position.set(x!,y!,z!);scene.add(light);
      }
      points.forEach((p,i)=>{
        const g=makeModule(i);g.position.copy(p);root.add(g);blocks.push(g);
        const label=document.createElement('span');label.textContent=NAMES[i]!;
        label.style.cssText='position:absolute;transform:translate(-50%,-50%);font:700 18px/1.1 system-ui;color:#effffa;white-space:nowrap;text-shadow:0 1px 4px #071c24;opacity:0';
        panel.append(label);labels.push(label);
      });
      const fiberMat=new THREE.MeshBasicMaterial({color:0x65e8d6,transparent:true,opacity:.86});
      const haloMat=new THREE.MeshBasicMaterial({color:0x2dd4bf,transparent:true,opacity:.12,depthWrite:false,blending:THREE.AdditiveBlending});
      const portMat=new THREE.MeshBasicMaterial({color:0x9affed});
      const portGeo=new THREE.SphereGeometry(.048,12,8),pulseGeo=new THREE.SphereGeometry(.062,16,12);
      EDGES.forEach(([a,b])=>{
        const path=route(points[a]!,points[b]!,a,b);curves.push(path);
        const link=new THREE.Group();root.add(link);links.push(link);
        link.add(new THREE.Mesh(new THREE.TubeGeometry(path,48,.023,8,false),fiberMat));
        link.add(new THREE.Mesh(new THREE.TubeGeometry(path,48,.057,8,false),haloMat));
        for(const t of [0,1]){const port=new THREE.Mesh(portGeo,portMat);port.position.copy(path.getPoint(t));link.add(port);}
        const stream:THREE.Mesh<THREE.SphereGeometry,THREE.MeshBasicMaterial>[]=[];
        for(let j=0;j<5;j++){
          const m=new THREE.Mesh(pulseGeo,new THREE.MeshBasicMaterial({color:j===0?0xe8fffa:0x57f5dc,transparent:true,opacity:0,depthWrite:false}));
          m.scale.setScalar(1.18-j*.16);root.add(m);stream.push(m);
        }streams.push(stream);
      });
      renderer.domElement.addEventListener('webglcontextlost',lost);
      reduced.addEventListener('change',motionChanged);
      resize=new ResizeObserver(()=>{if(reduced.matches)tick(performance.now());});resize.observe(panel);
      panel.style.display='block';tick(begin);
    }catch(e){console.warn('[Organization3D]',e);failed=true;stop();}
    function fit(w:number,h:number){
      width=w;height=h;camera.aspect=w/h;
      const tan=Math.tan(THREE.MathUtils.degToRad(camera.fov*.5));
      // Conservative bounds for the complete model throughout its small rotation.
      // x <= 4.2, y <= 2.32, z <= 1.05, including decorative halos.
      const distance=1.05+Math.max(4.2/(tan*camera.aspect*.91),2.32/(tan*.90));
      camera.position.set(0,0,distance);camera.lookAt(0,0,0);camera.updateMatrixWorld(true);camera.updateProjectionMatrix();renderer.setSize(w,h,false);
    }
    function draw(now:number){
      const w=panel.clientWidth,h=panel.clientHeight;if(!w||!h)return;
      if(w!==width||h!==height)fit(w,h);
      const t=reduced.matches?5:(now-begin)/1000;
      root.rotation.set(reduced.matches?0:.035+Math.sin(t*.42)*.035,reduced.matches?0:Math.sin(t*.46)*.15,0);
      blocks.forEach((g,i)=>{
        const delay=i===0?0:i<3?.65:1.3;
        const f=THREE.MathUtils.clamp((t-delay)*2,0,1);
        g.scale.setScalar(Math.max(.001,1-Math.pow(1-f,3)));
        labels[i]!.style.opacity=String(THREE.MathUtils.smoothstep(f,.48,.95));
      });
      links.forEach((g,i)=>{g.visible=t>(i<2?.65:1.3);});
      streams.forEach((s,i)=>s.forEach((m,j)=>{
        // Preserve the original top-down rhythm: 0.65 cycles/s, lower tier phase +0.55.
        const f=((t*.65+(i<2?0:.55))%1)-j*.045;
        m.visible=!reduced.matches&&t>2&&f>=0;
        const u=THREE.MathUtils.clamp(f,0,1);
        m.position.copy(curves[i]!.getPointAt(u));
        m.material.opacity=(1-j*.17)*THREE.MathUtils.smoothstep(u,0,.065)*(1-THREE.MathUtils.smoothstep(u,.94,1));
      }));
      root.updateMatrixWorld(true);
      blocks.forEach((g,i)=>{
        const label=labels[i]!,half=SIZES[i]!.w*.42;
        labelCenter.set(0,.015,.22).applyMatrix4(g.matrixWorld).project(camera);
        labelLeft.set(-half,.015,.22).applyMatrix4(g.matrixWorld).project(camera);
        labelRight.set(half,.015,.22).applyMatrix4(g.matrixWorld).project(camera);
        label.style.left=`${(labelCenter.x+1)*50}%`;label.style.top=`${(1-labelCenter.y)*50}%`;
        const px=Math.abs(labelRight.x-labelLeft.x)*w*.5;
        if(g.scale.x>.98)label.style.fontSize=`${Math.max(8,Math.min(i===0?20:18,px/(NAMES[i]!.length*.62+.8)))}px`;
      });
      adaptResolution(renderer);renderer.render(scene,camera);svg!.style.visibility='hidden';
    }
    function tick(now:number){
      const active=cleanup;
      if(!active)return;
      try{draw(now);if(cleanup===active&&!reduced.matches)frame=requestAnimationFrame(tick);}
      catch(e){console.warn('[Organization3D]',e);failed=true;stop();}
    }
  }
  function sync(){if(!slide!.classList.contains('present')||document.hidden||failed){stop();return;}if(!cleanup)start();}
  const observer=new MutationObserver(sync);observer.observe(slide,{attributes:true,attributeFilter:['class']});
  document.addEventListener('visibilitychange',sync);sync();
  return ()=>{observer.disconnect();document.removeEventListener('visibilitychange',sync);stop();panel.remove();host.style.position=oldPosition;};
}
