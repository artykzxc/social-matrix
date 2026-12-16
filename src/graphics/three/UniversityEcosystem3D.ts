import { adaptResolution } from './AdaptiveResolution';
import * as THREE from 'three';

// University Ecosystem 2.0 — four subsystems, four bidirectional channels.
const COLORS = [0x2dd4bf, 0x38bdf8, 0xa78bfa, 0xfbbf24];
const NAMES = ['Администрация', 'Факультеты', 'Преподаватели', 'Студенты'];
const TINTS = [0x174f4d, 0x18476b, 0x42316d, 0x70501c];
const ease = (x: number) => 1 - Math.pow(1 - THREE.MathUtils.clamp(x, 0, 1), 3);

function optical(color: number, tint: number) {
  return new THREE.MeshPhysicalMaterial({color:tint, emissive:color, emissiveIntensity:.13,
    metalness:.32, roughness:.29, clearcoat:.9, clearcoatRoughness:.22});
}
function glow(color: number, opacity: number) {
  return new THREE.MeshBasicMaterial({color, transparent:true, opacity, depthWrite:false,
    blending:THREE.AdditiveBlending});
}
function fresnel(color: number, strength: number) {
  return new THREE.ShaderMaterial({uniforms:{tint:{value:new THREE.Color(color)},strength:{value:strength}},
    vertexShader:`varying vec3 n;varying vec3 v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}`,
    fragmentShader:`uniform vec3 tint;uniform float strength;varying vec3 n;varying vec3 v;void main(){float f=pow(1.-abs(dot(normalize(n),normalize(v))),2.8);gl_FragColor=vec4(tint,f*strength);}`,
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
}
function ring(radius: number, thickness: number, material: THREE.Material) {
  return new THREE.Mesh(new THREE.TorusGeometry(radius,thickness,8,80),material);
}
function box(w: number,h: number,d: number,material: THREE.Material,x: number,y: number,z: number) {
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);
  mesh.position.set(x,y,z);return mesh;
}
function lineSegments(points: number[],color: number,opacity: number) {
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  return new THREE.LineSegments(geo,new THREE.LineBasicMaterial({color,transparent:true,opacity}));
}
function platform(g: THREE.Group,color: number) {
  const base=new THREE.Mesh(new THREE.CylinderGeometry(.79,.86,.12,48),
    new THREE.MeshStandardMaterial({color:0x10232e,metalness:.48,roughness:.38}));
  base.position.y=-.48;g.add(base);
  for(const [r,y,thickness] of [[.82,-.415,.014],[.74,-.54,.011]]) {
    const rail=ring(r,thickness,glow(color,.83));rail.rotation.x=Math.PI/2;rail.position.y=y;g.add(rail);
  }
  const marks:number[]=[];
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16,inner=i%4===0?.65:.70;
    marks.push(Math.cos(a)*inner,-.409,Math.sin(a)*inner,Math.cos(a)*.77,-.409,Math.sin(a)*.77);
  }
  g.add(lineSegments(marks,color,.6));
}
function building(g: THREE.Group, x:number,z:number,w:number,h:number,d:number,
  color:number,material:THREE.Material,trim:THREE.Material) {
  const y=-.40+h/2;
  const body=box(w,h,d,material,x,y,z);g.add(body);
  body.add(new THREE.LineSegments(new THREE.EdgesGeometry(body.geometry),
    new THREE.LineBasicMaterial({color,transparent:true,opacity:.58})));
  g.add(box(w+.065,.045,d+.065,trim,x,-.40+h+.015,z));
  g.add(box(w*.76,.035,d*.76,material,x,-.40+h+.055,z));
  // Recessed-looking facade lines; one geometry per building, no individual window meshes.
  const lines:number[]=[];
  const floorCount=Math.max(2,Math.round(h/.15));
  for(let f=1;f<=floorCount;f++){
    const yy=-.40+h*f/(floorCount+1);
    for(const side of [-1,1]){
      const zz=z+side*(d/2+.003),xx=x+side*(w/2+.003);
      for(const k of [-1,0,1]){
        const cx=x+k*w*.24,cz=z+k*d*.24;
        lines.push(cx-w*.075,yy,zz,cx+w*.075,yy,zz,xx,yy,cz-d*.075,xx,yy,cz+d*.075);
      }
    }
  }
  g.add(lineSegments(lines,color,.9));
}
function campus(g: THREE.Group,i:number,color:number,tint:number) {
  const mat=optical(color,tint),trim=new THREE.MeshBasicMaterial({color,transparent:true,opacity:.72});
  if(i===0){
    building(g,0,-.06,.40,.96,.43,color,mat,trim);
    building(g,-.46,.08,.36,.50,.43,color,mat,trim);
    building(g,.46,.08,.36,.64,.43,color,mat,trim);
    g.add(box(.065,.16,.065,trim,0,.66,-.06));
  }else{
    building(g,-.44,.08,.35,.65,.46,color,mat,trim);
    building(g,0,-.10,.40,.83,.43,color,mat,trim);
    building(g,.44,.08,.35,.56,.46,color,mat,trim);
    g.add(box(.94,.045,.12,mat,0,-.18,.32));
  }
}
function community(g: THREE.Group,i:number,color:number,tint:number) {
  const n=i===2?5:7;
  // Retain the original five/seven members and their ring topology.
  const points=Array.from({length:n},(_,j)=>{
    const a=j*2*Math.PI/n;
    return new THREE.Vector3(.54*Math.cos(a),.07+.20*Math.sin(a),.34*Math.sin(a*2+.45));
  });
  const nodeGeo=new THREE.SphereGeometry(.145,24,16), cageGeo=new THREE.IcosahedronGeometry(.175,0);
  const mat=optical(color,tint),edgeMat=new THREE.LineBasicMaterial({color,transparent:true,opacity:.66});
  const fiber=new THREE.MeshBasicMaterial({color,transparent:true,opacity:.83}),halo=glow(color,.12);
  const cageEdges=new THREE.EdgesGeometry(cageGeo);cageGeo.dispose();
  points.forEach((p,j)=>{
    const node=new THREE.Group();node.position.copy(p);g.add(node);
    node.add(new THREE.Mesh(nodeGeo,mat),new THREE.LineSegments(cageEdges,edgeMat));
    const rim=ring(.154,.009,fiber);rim.rotation.set(.65,.4+j*.25,0);node.add(rim);
    const link=new THREE.LineCurve3(p,points[(j+1)%n]!);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(link,8,.014,6,false),fiber),
      new THREE.Mesh(new THREE.TubeGeometry(link,8,.036,6,false),halo));
  });
}

export function mountUniversityEcosystem3D():()=>void {
  const host=document.getElementById('university-network');
  const slide=host?.closest('section'),svg=host?.querySelector('svg');
  if(!host||!slide||!svg)return ()=>{};
  const panel=document.createElement('div');
  panel.style.cssText='position:absolute;inset:0 0 24px;display:none;overflow:hidden;pointer-events:none';
  panel.setAttribute('aria-hidden','true');
  const oldPosition=host.style.position,oldVisibility=svg.style.visibility;
  if(getComputedStyle(host).position==='static')host.style.position='relative';
  host.append(panel);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let active:{dispose:()=>void}|null=null,failed=false;
  function stop(){
    const previous=active;active=null;previous?.dispose();
    panel.replaceChildren();panel.style.display='none';svg!.style.visibility=oldVisibility;
  }
  function start(){
    const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true});
    const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(36,1,.1,100);
    let frame=0,resize:ResizeObserver|undefined;
    const lost=(e:Event)=>{e.preventDefault();failed=true;stop();};
    const session={dispose:()=>{
      cancelAnimationFrame(frame);resize?.disconnect();reduced.removeEventListener('change',motionChanged);
      renderer.domElement.removeEventListener('webglcontextlost',lost);
      const gs=new Set<THREE.BufferGeometry>(),ms=new Set<THREE.Material>();
      scene.traverse(o=>{if(o instanceof THREE.Mesh||o instanceof THREE.Line){gs.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])ms.add(m);}});
      gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());renderer.dispose();renderer.forceContextLoss();
    }};
    active=session;
    function motionChanged(){cancelAnimationFrame(frame);frame=0;tick(performance.now());}
    renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setClearColor(0,0);
    renderer.domElement.style.cssText='display:block;width:100%;height:100%';panel.append(renderer.domElement);
    scene.add(new THREE.HemisphereLight(0xc9f4ff,0x17243d,1.55));
    for(const [x,y,z,c,power] of [[-4,5,7,0xffffff,2.2],[4,2,-5,0x2dd4bf,1.8],[3,-3,5,0x8b9dff,.65]]){
      const light=new THREE.DirectionalLight(c,power);light.position.set(x,y,z);scene.add(light);
    }
    const points=[new THREE.Vector3(-2.72,1.32,-.20),new THREE.Vector3(2.72,1.32,.20),
      new THREE.Vector3(-2.72,-1.32,.20),new THREE.Vector3(2.72,-1.32,-.20)];
    const core=new THREE.Group();scene.add(core);
    const sphere=new THREE.SphereGeometry(1,40,28);
    const center=new THREE.Mesh(new THREE.IcosahedronGeometry(.65,2),optical(0x2dd4bf,0x154d50));core.add(center);
    const shell=new THREE.Mesh(sphere,fresnel(0x5eead4,.43));shell.scale.setScalar(.76);core.add(shell);
    const cageSource=new THREE.IcosahedronGeometry(.70,1);
    const cage=new THREE.LineSegments(new THREE.EdgesGeometry(cageSource),new THREE.LineBasicMaterial({color:0x5eead4,transparent:true,opacity:.32}));
    cageSource.dispose();core.add(cage);
    const rings:THREE.Mesh[]=[];
    for(let i=0;i<3;i++){
      const r=ring(.79+i*.085,.013,glow(i===1?0x99f6e4:0x2dd4bf,.78));core.add(r);rings.push(r);
    }
    const ticks:number[]=[];
    for(let j=0;j<48;j++){
      const a=j*Math.PI/24,r=j%4===0?.89:.925;
      ticks.push(r*Math.cos(a),r*Math.sin(a),0,.96*Math.cos(a),.96*Math.sin(a),0);
    }
    const dial=lineSegments(ticks,0x5eead4,.48);rings[2]!.add(dial);
    const groups:THREE.Group[]=[],labels:HTMLSpanElement[]=[];
    function label(name:string,color:string){
      const l=document.createElement('span');l.textContent=name;
      l.style.cssText=`position:absolute;transform:translate(-50%,-50%);font:700 18px/1.15 system-ui;color:${color};white-space:nowrap;text-shadow:0 2px 5px #050b15,0 0 9px #050b15;opacity:0`;
      panel.append(l);return l;
    }
    const centerLabel=label('Университет','#d7fff8');
    const labelColors=['#b5fff0','#b7eaff','#e0d5ff','#ffe4a3'];
    const curves:THREE.LineCurve3[]=[],channels:THREE.Group[]=[];
    const streams:THREE.Mesh<THREE.SphereGeometry,THREE.MeshBasicMaterial>[][]=[];
    const pulseGeo=new THREE.SphereGeometry(1,16,12);
    points.forEach((p,i)=>{
      const c=COLORS[i]!,tint=TINTS[i]!;
      const g=new THREE.Group();g.position.copy(p);scene.add(g);groups.push(g);labels.push(label(NAMES[i]!,labelColors[i]!));
      platform(g,c);
      if(i<2)campus(g,i,c,tint);else community(g,i,c,tint);
      const aura=new THREE.Mesh(sphere,fresnel(c,.20));aura.scale.setScalar(.83);g.add(aura);
      const direction=p.clone().normalize();
      const curve=new THREE.LineCurve3(direction.clone().multiplyScalar(.73),p.clone().addScaledVector(direction,-.64));
      curves.push(curve);const channel=new THREE.Group();scene.add(channel);channels.push(channel);
      const bright=new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.88});
      channel.add(new THREE.Mesh(new THREE.TubeGeometry(curve,16,.024,8,false),bright),
        new THREE.Mesh(new THREE.TubeGeometry(curve,16,.065,8,false),glow(c,.15)));
      for(const u of [0,1]){
        const port=new THREE.Mesh(pulseGeo,bright);port.scale.setScalar(.058);port.position.copy(curve.getPoint(u));channel.add(port);
      }
      const trail:THREE.Mesh<THREE.SphereGeometry,THREE.MeshBasicMaterial>[]=[];
      for(let j=0;j<2;j++)for(let k=0;k<5;k++){
        const m=new THREE.Mesh(pulseGeo,new THREE.MeshBasicMaterial({color:k===0?0xffffff:c,transparent:true,opacity:0,depthWrite:false}));
        m.scale.setScalar(.081-k*.012);scene.add(m);trail.push(m);
      }streams.push(trail);
    });
    let width=0,height=0;const begin=performance.now(),projected=new THREE.Vector3();
    function place(l:HTMLElement,p:THREE.Vector3){
      projected.copy(p).project(camera);l.style.left=`${(projected.x+1)*50}%`;l.style.top=`${(1-projected.y)*50}%`;
    }
    function fit(w:number,h:number){
      width=w;height=h;camera.aspect=w/h;
      const tan=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
      // Include all moving modules, rings and the lower label area in the bounds.
      const distance=1.04+Math.max(3.67/(tan*camera.aspect*.94),2.39/(tan*.93));
      camera.position.set(0,0,distance);camera.lookAt(0,0,0);camera.updateMatrixWorld(true);camera.updateProjectionMatrix();renderer.setSize(w,h,false);
      const font=Math.max(10,Math.min(19,w*.028,h*.052));
      labels.forEach(l=>{l.style.fontSize=`${font}px`;});centerLabel.style.fontSize=`${Math.min(20,font+1)}px`;
    }
    function draw(now:number){
      const w=panel.clientWidth,h=panel.clientHeight;if(!w||!h)return;
      if(w!==width||h!==height)fit(w,h);
      const t=reduced.matches?6:(now-begin)/1000;
      core.scale.setScalar(Math.max(.001,ease(t*2)));
      center.rotation.set(.14,t*.28,.06);cage.rotation.set(.14,t*.28,.06);
      rings.forEach((r,i)=>{r.rotation.set(.56+i*.70,t*.19+i*.72,t*.12+i);});
      centerLabel.style.opacity=String(ease((t-.25)*2));place(centerLabel,new THREE.Vector3(0,-1.04,0));
      groups.forEach((g,i)=>{
        const f=THREE.MathUtils.clamp((t-.4-i*.24)*2,0,1);
        g.scale.setScalar(Math.max(.001,ease(f)));
        g.rotation.set(.18+Math.sin(t*.42+i)*.055,i<2?t*(i%2?.27:-.23):Math.sin(t*.36+i)*.48,0);
        channels[i]!.visible=f>.5;labels[i]!.style.opacity=String(THREE.MathUtils.smoothstep(f,.55,1));
        place(labels[i]!,projectedLabel(points[i]!));
      });
      streams.forEach((s,i)=>s.forEach((m,j)=>{
        // Same 0.55 cycles/s, subsystem phase and two-way flow as v1.
        const k=j%5,f=((t*.55+i*.16+(j>=5?.5:0))%1)-k*.035;
        const u=THREE.MathUtils.clamp(f,0,1);
        m.visible=!reduced.matches&&t>2&&f>=0;
        m.position.copy(curves[i]!.getPoint(j>=5?1-u:u));
        m.material.opacity=(1-k*.17)*THREE.MathUtils.smoothstep(u,0,.055)*(1-THREE.MathUtils.smoothstep(u,.94,1));
      }));
      if(!reduced.matches)adaptResolution(renderer);
      renderer.render(scene,camera);svg!.style.visibility='hidden';
    }
    const labelPoint=new THREE.Vector3();
    function projectedLabel(p:THREE.Vector3){labelPoint.copy(p);labelPoint.y-=.86;return labelPoint;}
    function tick(now:number){
      if(active!==session)return;
      try{draw(now);if(active===session&&!reduced.matches)frame=requestAnimationFrame(tick);}
      catch(e){console.warn('[University3D]',e);failed=true;stop();}
    }
    renderer.domElement.addEventListener('webglcontextlost',lost);
    reduced.addEventListener('change',motionChanged);
    resize=new ResizeObserver(()=>{if(reduced.matches)tick(performance.now());});resize.observe(panel);
    panel.style.display='block';tick(begin);
  }
  function sync(){
    if(!slide!.classList.contains('present')||document.hidden||failed){stop();return;}
    if(!active){try{start();}catch(e){console.warn('[University3D]',e);failed=true;stop();}}
  }
  const observer=new MutationObserver(sync);observer.observe(slide,{attributes:true,attributeFilter:['class']});
  document.addEventListener('visibilitychange',sync);sync();
  return ()=>{observer.disconnect();document.removeEventListener('visibilitychange',sync);stop();panel.remove();host.style.position=oldPosition;};
}
