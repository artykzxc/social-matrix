import { adaptResolution } from '../graphics/three/AdaptiveResolution';
import * as T from 'three';
type Node = {id:number; group:number; x:number; y:number};
type Link = {source:Node; target:Node; bridge:boolean};
const colors = [0x38bdf8,0xa78bfa,0x2dd4bf];
export class GroupLab3D {
 private renderer: T.WebGLRenderer;
 private scene = new T.Scene();
 private camera = new T.PerspectiveCamera(38,1,.1,100);
 private root = new T.Group();
 private vertices = new Map<number,T.Mesh>();
 private edges: {mesh:T.Mesh; link:Link}[] = [];
 private signals: {mesh:T.Mesh; a:T.Vector3; b:T.Vector3; phase:number}[] = [];
 private frame = 0;
 private observer: MutationObserver;
 private resize: ResizeObserver;
 private svg: SVGSVGElement | null;
 private labels: HTMLDivElement[] = [];
 private reduced = matchMedia('(prefers-reduced-motion: reduce)');
 private disposed = false;
 constructor(private host:HTMLElement, nodes:Node[], links:Link[], private select:(id:number)=>void) {
  this.svg=host.querySelector('svg');
  this.renderer=new T.WebGLRenderer({alpha:true,antialias:true});
  const canvas=this.renderer.domElement;
  canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;cursor:pointer';
  this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));
  this.scene.add(this.root,new T.AmbientLight(0xc7e7ff,1.5));
  const light=new T.DirectionalLight(0xffffff,3); light.position.set(-3,5,7); this.scene.add(light);
  const rim=new T.DirectionalLight(0x818cf8,3);rim.position.set(4,-2,-5);this.scene.add(rim);
  const positions=new Map<number,T.Vector3>();
  const centers=[[-2.7,1.05],[2.7,1.05],[0,-1.55]];
  const sphere=new T.SphereGeometry(.18,24,16);
  for(const n of nodes){
   const groupNodes=nodes.filter(v=>v.group===n.group); const i=groupNodes.indexOf(n);
   const a=i*2.399963; const y=1-2*(i+.5)/groupNodes.length; const r=Math.sqrt(1-y*y);
   const [cx,cy]=centers[n.group]; const pos=new T.Vector3(cx+1.03*r*Math.cos(a),cy+1.03*y,1.03*r*Math.sin(a));positions.set(n.id,pos);
   const material=new T.MeshStandardMaterial({color:colors[n.group],emissive:colors[n.group],emissiveIntensity:.35,roughness:.38,metalness:.35,transparent:true});
   const mesh=new T.Mesh(sphere,material);mesh.position.copy(pos);mesh.userData.id=n.id;this.root.add(mesh);this.vertices.set(n.id,mesh);
   const halo=new T.Mesh(new T.SphereGeometry(.23,20,12),new T.ShaderMaterial({uniforms:{tint:{value:new T.Color(colors[n.group])}},vertexShader:`varying vec3 N; varying vec3 V; void main(){vec4 p=modelViewMatrix*vec4(position,1.);N=normalize(normalMatrix*normal);V=normalize(-p.xyz);gl_Position=projectionMatrix*p;}`,fragmentShader:`uniform vec3 tint; varying vec3 N; varying vec3 V; void main(){float f=pow(1.-abs(dot(normalize(N),normalize(V))),2.);gl_FragColor=vec4(tint,f*.65);}`,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));mesh.add(halo);
  }
  for(const [i,c] of centers.entries()){
   const shell=new T.Mesh(new T.SphereGeometry(1.23,32,20),new T.MeshBasicMaterial({color:colors[i],wireframe:true,transparent:true,opacity:.055,depthWrite:false}));shell.position.set(c[0],c[1],0);this.root.add(shell);
   const label=document.createElement('div');label.textContent=`GROUP 0${i+1} · ${nodes.filter(n=>n.group===i).length}`;label.style.cssText='position:absolute;pointer-events:none;transform:translate(-50%,-50%);font:700 14px sans-serif;color:#e2e8f0;text-shadow:0 2px 5px #000;white-space:nowrap';host.append(label);this.labels.push(label);
  }
  for(const link of links){const a=positions.get(link.source.id)!,b=positions.get(link.target.id)!;const color=link.bridge?0xffc54d:colors[link.source.group];const mesh=new T.Mesh(new T.TubeGeometry(new T.LineCurve3(a,b),1,link.bridge?.038:.018,6,false),new T.MeshBasicMaterial({color,transparent:true,opacity:link.bridge?.95:.55}));this.root.add(mesh);this.edges.push({mesh,link});if(link.bridge){const pulse=new T.Mesh(new T.SphereGeometry(.085,12,8),new T.MeshBasicMaterial({color:0xffdf80}));this.root.add(pulse);this.signals.push({mesh:pulse,a,b,phase:this.signals.length*.31});}}
  host.append(canvas);this.labels.forEach(l=>host.append(l));
  if(this.svg){this.svg.style.opacity='0';this.svg.style.pointerEvents='none';this.svg.addEventListener('focusin',this.focus);this.svg.addEventListener('focusout',this.blur);}
  canvas.addEventListener('click',this.click);canvas.addEventListener('webglcontextlost',this.lost);
  this.observer=new MutationObserver(this.sync);const section=host.closest('section');if(section)this.observer.observe(section,{attributes:true,attributeFilter:['class']});
  this.resize=new ResizeObserver(this.sync);this.resize.observe(host);this.sync();
 }
 private focus=()=>{if(this.svg){this.svg.style.opacity='1';this.renderer.domElement.style.opacity='0';this.labels.forEach(l=>l.style.opacity='0');} };
 private blur=()=>{if(this.svg){this.svg.style.opacity='0';this.renderer.domElement.style.opacity='1';this.labels.forEach(l=>l.style.opacity='1');}};
 private click=(e:MouseEvent)=>{const rect=this.renderer.domElement.getBoundingClientRect();const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2),this.camera);const hit=ray.intersectObjects([...this.vertices.values()],false)[0];if(hit)this.select(hit.object.userData.id);};
 private lost=(e:Event)=>{e.preventDefault();this.destroy();};
 private sync=()=>{if(this.disposed)return;cancelAnimationFrame(this.frame);this.frame=0;if(!this.host.closest('section')?.classList.contains('present'))return;const w=this.host.clientWidth,h=this.host.clientHeight;if(!w||!h)return;this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.position.set(0,0,Math.max(10.5,14/this.camera.aspect));this.camera.updateProjectionMatrix();this.camera.updateMatrixWorld(true);this.tick(performance.now());};
 private tick=(time:number)=>{if(this.disposed)return;const t=this.reduced.matches?0:time*.001;this.root.rotation.y=Math.sin(t*.45)*.24;this.root.rotation.x=Math.sin(t*.31)*.09;this.root.updateMatrixWorld(true);for(const s of this.signals)s.mesh.position.lerpVectors(s.a,s.b,(t*.45+s.phase)%1);const centers=[[-2.7,2.38],[2.7,2.38],[0,-2.86]];this.labels.forEach((l,i)=>{const p=this.root.localToWorld(new T.Vector3(centers[i][0],centers[i][1],0)).project(this.camera);l.style.left=`${(p.x+1)*50}%`;l.style.top=`${(1-p.y)*50}%`;});adaptResolution(this.renderer);this.renderer.render(this.scene,this.camera);if(!this.reduced.matches)this.frame=requestAnimationFrame(this.tick);};
 highlight(id:number|null,neighbors:Set<number>){for(const [key,m] of this.vertices){const mat=m.material as T.MeshStandardMaterial;mat.opacity=id===null||id===key||neighbors.has(key)?1:.2;m.scale.setScalar(id===key?1.5:1);mat.emissiveIntensity=id===key?1.5:.35;}for(const {mesh,link} of this.edges)(mesh.material as T.MeshBasicMaterial).opacity=id===null?(link.bridge?.95:.55):(link.source.id===id||link.target.id===id?1:.06);if(this.reduced.matches)this.sync();}
 destroy(){if(this.disposed)return;this.disposed=true;cancelAnimationFrame(this.frame);this.observer.disconnect();this.resize.disconnect();this.svg?.removeEventListener('focusin',this.focus);this.svg?.removeEventListener('focusout',this.blur);if(this.svg){this.svg.style.opacity='';this.svg.style.pointerEvents='';}this.labels.forEach(l=>l.remove());this.renderer.domElement.removeEventListener('webglcontextlost',this.lost);this.renderer.domElement.remove();const geometries=new Set<T.BufferGeometry>();const materials=new Set<T.Material>();this.scene.traverse(o=>{if(o instanceof T.Mesh){geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);}});geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());this.renderer.dispose();this.renderer.forceContextLoss();}
}
