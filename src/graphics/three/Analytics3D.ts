import { adaptResolution } from './AdaptiveResolution';
import * as THREE from 'three';

type Node = {id:string;x:number;y:number;score:number};
type Edge = {source:string;target:string};
export class Analytics3D {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(40,1,.1,100);
  private group = new THREE.Group();
  private layer = document.createElement('div');
  private labels = new Map<string,HTMLButtonElement>();
  private nodes = new Map<string,THREE.Group>();
  private pulses: {mesh:THREE.Mesh;a:THREE.Vector3;b:THREE.Vector3;phase:number}[]=[];
  private frame=0;
  private observer:MutationObserver;
  private resizeObserver:ResizeObserver;
  private reduced=matchMedia('(prefers-reduced-motion: reduce)');
  private svg:SVGSVGElement|null=null;
  private failed=false;
  private slide:HTMLElement|null;
  private originalPosition:string;
  constructor(private host:HTMLElement, private select:(id:string)=>void){
    this.renderer=new THREE.WebGLRenderer({alpha:true,antialias:true});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio*1.5,2));
    this.slide=host.closest('section');
    this.originalPosition=host.style.position;
    host.style.position='relative';
    this.layer.style.cssText='position:absolute;inset:0;display:none;overflow:hidden;';
    this.renderer.domElement.style.cssText='width:100%;height:100%;display:block;';
    this.renderer.domElement.setAttribute('aria-hidden','true');
    this.layer.append(this.renderer.domElement);host.append(this.layer);
    this.scene.add(this.group);
    this.scene.add(new THREE.AmbientLight(0xb9a5ff,1.4));
    const light=new THREE.DirectionalLight(0xffffff,3);light.position.set(-3,5,7);this.scene.add(light);
    this.observer=new MutationObserver(this.sync);if(this.slide)this.observer.observe(this.slide,{attributes:true,attributeFilter:['class']});
    this.resizeObserver=new ResizeObserver(this.sync);this.resizeObserver.observe(host);
    document.addEventListener('visibilitychange',this.sync);
    this.reduced.addEventListener('change',this.sync);
    this.renderer.domElement.addEventListener('webglcontextlost',this.lost);
  }
  private lost=(e:Event)=>{e.preventDefault();this.failed=true;this.stop();};
  private clear(){this.group.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();}});this.group.clear();this.nodes.clear();this.pulses=[];for(const l of this.labels.values())l.remove();this.labels.clear();}
  private tube(a:THREE.Vector3,b:THREE.Vector3,r:number,color:number,opacity:number){return new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(a,b),1,r,10,false),new THREE.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false}));}
  update(nodes:Node[],edges:Edge[],selected:string,path:string[],neighbors:Set<string>){
    this.stop();this.clear();this.svg=this.host.querySelector('svg');
    if(!this.layer.isConnected)this.host.append(this.layer);
    const positions=new Map<string,THREE.Vector3>();
    const pathEdges=new Set(path.slice(1).map((id,i)=>[path[i],id].sort().join('')));
    nodes.forEach((n,i)=>positions.set(n.id,new THREE.Vector3((n.x-290)/85,(190-n.y)/85,n.id==='A'?.85:Math.sin(i*2.1)*.65)));
    for(const e of edges){const a=positions.get(e.source)!,b=positions.get(e.target)!;const gold=pathEdges.has([e.source,e.target].sort().join(''));const active=e.source===selected||e.target===selected;const color=gold?0xffc84b:active?0xb69aff:0x7555bb;const opacity=gold?1:path.length?.18:active?.85:.38;this.group.add(this.tube(a,b,gold?.045:.025,color,opacity));this.group.add(this.tube(a,b,gold?.10:.06,color,opacity*.15));if(gold||(!path.length&&active)){const mesh=new THREE.Mesh(new THREE.SphereGeometry(gold?.085:.055,16,12),new THREE.MeshBasicMaterial({color}));this.group.add(mesh);const idx=path.indexOf(e.source);const reverse=gold&&idx>path.indexOf(e.target);this.pulses.push({mesh,a:reverse?b:a,b:reverse?a:b,phase:gold?Math.min(idx,path.indexOf(e.target)):this.pulses.length*.27});}}
    for(const n of nodes){const g=new THREE.Group();g.position.copy(positions.get(n.id)!);const radius=.16+.28*n.score;const color=path.includes(n.id)?0xffc84b:n.id===selected?0xe1d4ff:neighbors.has(n.id)?0xa78bfa:0x8062cc;
      const shell=new THREE.Mesh(new THREE.SphereGeometry(radius,32,24),new THREE.ShaderMaterial({uniforms:{tint:{value:new THREE.Color(color)}},vertexShader:`varying vec3 n;varying vec3 v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}`,fragmentShader:`uniform vec3 tint;varying vec3 n;varying vec3 v;void main(){float f=pow(1.-abs(dot(normalize(n),normalize(v))),2.);gl_FragColor=vec4(tint*(.35+1.4*f),.35+.65*f);}`,transparent:true,depthWrite:false}));g.add(shell);
      g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(radius*.56,1),new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.65,roughness:.35,metalness:.4})));
      const ring=new THREE.Mesh(new THREE.TorusGeometry(radius*1.3,.014,8,64),new THREE.MeshBasicMaterial({color,transparent:true,opacity:n.id===selected?1:.55}));ring.rotation.set(.8,.5,0);g.add(ring);this.group.add(g);this.nodes.set(n.id,g);
      const label=document.createElement('button');label.type='button';label.textContent=`${n.id} · ${n.score.toFixed(3)}`;label.setAttribute('aria-label',`Участник ${n.id}, центральность ${n.score.toFixed(3)}`);label.setAttribute('aria-pressed',String(n.id===selected));label.style.cssText=`position:absolute;transform:translate(-50%,-50%);background:#101225e8;color:#fff;border:1px solid ${n.id===selected?'#fff':'#8062cc'};border-radius:6px;padding:4px 8px;font:600 14px system-ui;white-space:nowrap;cursor:pointer;`;label.onclick=()=>{this.select(n.id);this.labels.get(n.id)?.focus();};this.layer.append(label);this.labels.set(n.id,label);
    }this.sync();
  }
  private stop(){cancelAnimationFrame(this.frame);this.frame=0;this.layer.style.display='none';if(this.svg){this.svg.style.visibility='';this.svg.removeAttribute('aria-hidden');}}
  private sync=()=>{if(this.failed||document.hidden||!this.slide?.classList.contains('present')||!this.host.clientWidth||!this.host.clientHeight){this.stop();return;}cancelAnimationFrame(this.frame);this.frame=0;const w=this.host.clientWidth,h=this.host.clientHeight;this.camera.aspect=w/h;this.camera.position.set(0,0,Math.max(6.8,9.8/this.camera.aspect));this.camera.lookAt(0,0,0);this.camera.updateProjectionMatrix();this.renderer.setSize(w,h,false);this.layer.style.display='block';try{this.draw(performance.now());if(this.svg){this.svg.style.visibility='hidden';this.svg.setAttribute('aria-hidden','true');}}catch{this.failed=true;this.stop();}};
  private draw=(now:number)=>{const t=this.reduced.matches?0:now/1000;this.group.rotation.y=.16+Math.sin(t*.55)*.32;this.group.rotation.x=.09+Math.sin(t*.4)*.12;this.group.updateMatrixWorld(true);for(const [id,g] of this.nodes){const ring=g.children[2]!;ring.rotation.z=t*.6;const v=g.getWorldPosition(new THREE.Vector3()).project(this.camera);const l=this.labels.get(id)!;l.style.left=`${(v.x*.5+.5)*100}%`;l.style.top=`${(-v.y*.5+.5)*100}%`;}
    for(const p of this.pulses){const q=((t*.65-p.phase)%1+1)%1;p.mesh.position.lerpVectors(p.a,p.b,q);p.mesh.visible=!this.reduced.matches;}adaptResolution(this.renderer);this.renderer.render(this.scene,this.camera);if(!this.reduced.matches)this.frame=requestAnimationFrame(this.draw);};
  destroy(){this.stop();this.observer.disconnect();this.resizeObserver.disconnect();document.removeEventListener('visibilitychange',this.sync);this.reduced.removeEventListener('change',this.sync);this.renderer.domElement.removeEventListener('webglcontextlost',this.lost);this.clear();this.renderer.dispose();this.renderer.forceContextLoss();this.layer.remove();this.host.style.position=this.originalPosition;}
}
