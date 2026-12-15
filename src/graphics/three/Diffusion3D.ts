import { adaptResolution } from './AdaptiveResolution';
import * as THREE from 'three';
type Node = {id:string;group:number;x:number;y:number};
type Edge = {source:string;target:string;bridge:boolean};
type Signal = {source:string;target:string};
export class Diffusion3D {
  private renderer = new THREE.WebGLRenderer({alpha:true,antialias:true});
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(38,1,.1,100);
  private world = new THREE.Group();
  private layer = document.createElement('div');
  private labels = new Map<string,HTMLButtonElement>();
  private nodes = new Map<string,THREE.Group>();
  private signals: {a:THREE.Vector3;b:THREE.Vector3;trail:THREE.Mesh[]}[]=[];
  private rings: THREE.Mesh[]=[];
  private frame=0;
  private start=0;
  private duration=500;
  private svg:SVGSVGElement|null=null;
  private failed=false;
  private slide:HTMLElement|null;
  private observer:MutationObserver;
  private resize:ResizeObserver;
  private reduced=matchMedia('(prefers-reduced-motion: reduce)');
  private originalPosition:string;
  constructor(private host:HTMLElement,private select:(id:string)=>void){
    this.slide=host.closest('section');this.originalPosition=host.style.position;host.style.position='relative';
    this.renderer.setPixelRatio(Math.min(devicePixelRatio*1.5,2));
    this.layer.style.cssText='position:absolute;inset:0;overflow:hidden;display:none';
    this.renderer.domElement.style.cssText='width:100%;height:100%;display:block';this.renderer.domElement.setAttribute('aria-hidden','true');this.layer.append(this.renderer.domElement);
    this.scene.add(this.world,new THREE.AmbientLight(0xc4b5fd,1.6));const light=new THREE.DirectionalLight(0xffffff,3);light.position.set(-4,6,8);this.scene.add(light);
    this.observer=new MutationObserver(this.sync);if(this.slide)this.observer.observe(this.slide,{attributes:true,attributeFilter:['class']});
    this.resize=new ResizeObserver(this.sync);this.resize.observe(host);document.addEventListener('visibilitychange',this.sync);this.reduced.addEventListener('change',this.sync);this.renderer.domElement.addEventListener('webglcontextlost',this.lost);
  }
  private lost=(e:Event)=>{e.preventDefault();this.failed=true;this.stop();};
  private stop(){cancelAnimationFrame(this.frame);this.frame=0;this.layer.style.display='none';if(this.svg){this.svg.style.visibility='';this.svg.removeAttribute('aria-hidden');}}
  private clear(){this.world.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();}});this.world.clear();this.nodes.clear();this.signals=[];this.rings=[];for(const l of this.labels.values())l.remove();this.labels.clear();}
  private tube(a:THREE.Vector3,b:THREE.Vector3,r:number,color:number,opacity:number){return new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(a,b),1,r,8,false),new THREE.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false}));}
  update(nodes:Node[],edges:Edge[],source:string,reached:Set<string>,fresh:Set<string>,signals:Signal[],interval:number){
    this.stop();this.clear();this.svg=this.host.querySelector('svg');this.host.append(this.layer);this.start=performance.now();this.duration=Math.min(500,interval*.75);
    const pos=new Map<string,THREE.Vector3>();
    for(const n of nodes){const i=n.id.charCodeAt(0)-65;pos.set(n.id,new THREE.Vector3((n.x-310)/67,(175-n.y)/67,Math.sin(i*2.1)*.65));}
    for(const e of edges){const a=pos.get(e.source)!,b=pos.get(e.target)!;const active=reached.has(e.source)&&reached.has(e.target);const color=e.bridge?0xffc84b:active?0xa78bfa:0x64748b;this.world.add(this.tube(a,b,e.bridge?.035:.022,color,active?.85:.32),this.tube(a,b,.065,color,active?.13:.035));}
    for(const n of nodes){const g=new THREE.Group();g.position.copy(pos.get(n.id)!);const color=n.id===source?0xfbbf24:fresh.has(n.id)?0x2dd4bf:reached.has(n.id)?0xa78bfa:0x475569;const r=n.id===source?.24:.19;
      g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(r*.78,2),new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:reached.has(n.id)?.65:.12,metalness:.35,roughness:.4})));
      g.add(new THREE.Mesh(new THREE.SphereGeometry(r,24,18),new THREE.ShaderMaterial({uniforms:{tint:{value:new THREE.Color(color)}},vertexShader:`varying vec3 n;varying vec3 v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}`,fragmentShader:`uniform vec3 tint;varying vec3 n;varying vec3 v;void main(){float f=pow(1.-abs(dot(normalize(n),normalize(v))),2.);gl_FragColor=vec4(tint*(.4+f),.12+.8*f);}`,transparent:true,depthWrite:false})));
      if(fresh.has(n.id)||n.id===source){const ring=new THREE.Mesh(new THREE.TorusGeometry(r*1.5,.018,8,48),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.8}));g.add(ring);this.rings.push(ring);}
      this.world.add(g);this.nodes.set(n.id,g);
      const l=document.createElement('button');l.type='button';l.textContent=n.id;l.setAttribute('aria-label',`Выбрать источник ${n.id}`);l.setAttribute('aria-pressed',String(n.id===source));l.style.cssText='position:absolute;transform:translate(-50%,-50%);border:0;background:transparent;color:white;text-shadow:0 1px 4px black;font:700 14px system-ui;min-width:28px;min-height:28px;cursor:pointer';l.onclick=()=>{this.select(n.id);this.labels.get(n.id)?.focus();};this.layer.append(l);this.labels.set(n.id,l);
    }
    for(const s of signals){const a=pos.get(s.source)!,b=pos.get(s.target)!;const trail=Array.from({length:6},(_,i)=>new THREE.Mesh(new THREE.SphereGeometry(.095-i*.011,12,8),new THREE.MeshBasicMaterial({color:0x5eead4,transparent:true,opacity:1-i*.15,depthWrite:false})));this.world.add(...trail);this.signals.push({a,b,trail});}
    this.sync();
  }
  private sync=()=>{if(this.failed||document.hidden||!this.slide?.classList.contains('present')||!this.host.clientWidth||!this.host.clientHeight){this.stop();return;}cancelAnimationFrame(this.frame);const w=this.host.clientWidth,h=this.host.clientHeight;this.camera.aspect=w/h;this.camera.position.set(0,0,Math.max(8.7,15/this.camera.aspect));this.camera.lookAt(0,0,0);this.camera.updateProjectionMatrix();this.renderer.setSize(w,h,false);this.layer.style.display='block';try{this.draw(performance.now());if(this.svg){this.svg.style.visibility='hidden';this.svg.setAttribute('aria-hidden','true');}}catch{this.failed=true;this.stop();}};
  private draw=(now:number)=>{const t=this.reduced.matches?0:now/1000;const q=Math.min(1,(now-this.start)/Math.max(1,this.duration));this.world.rotation.y=.18+Math.sin(t*.5)*.24;this.world.rotation.x=.12+Math.sin(t*.35)*.12;this.world.updateMatrixWorld(true);for(const [id,g] of this.nodes){const p=g.getWorldPosition(new THREE.Vector3()).project(this.camera);const l=this.labels.get(id)!;l.style.left=`${(p.x*.5+.5)*100}%`;l.style.top=`${(-p.y*.5+.5)*100}%`;}
    for(const ring of this.rings){ring.rotation.set(.6,t*.7,0);ring.scale.setScalar(1+(this.reduced.matches?0:q*.6));}
    for(const s of this.signals)s.trail.forEach((m,i)=>{const f=q-i*.075;m.visible=!this.reduced.matches&&f>=0&&f<1&&q<1;m.position.lerpVectors(s.a,s.b,Math.max(0,Math.min(1,f)));});adaptResolution(this.renderer);this.renderer.render(this.scene,this.camera);if(!this.reduced.matches)this.frame=requestAnimationFrame(this.draw);};
  destroy(){this.stop();this.observer.disconnect();this.resize.disconnect();document.removeEventListener('visibilitychange',this.sync);this.reduced.removeEventListener('change',this.sync);this.renderer.domElement.removeEventListener('webglcontextlost',this.lost);this.clear();this.renderer.dispose();this.renderer.forceContextLoss();this.layer.remove();this.host.style.position=this.originalPosition;}
}
