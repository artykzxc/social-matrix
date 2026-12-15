import { adaptResolution } from './AdaptiveResolution';
import * as THREE from 'three';

export function mountReferenceGroups3D(): () => void {
  const slide=document.querySelector<HTMLElement>('section[data-title="Референтные группы"]');
  const svg=slide?.querySelector<SVGSVGElement>('.reference-visual-stack .scientific-visual > svg');
  if(!slide||!svg||!svg.parentElement)return ()=>{};
  const host=svg.parentElement;
  const panel=document.createElement('div');
  panel.style.cssText='position:absolute;inset:8px 12px 30px;display:none;pointer-events:none;overflow:hidden';
  host.append(panel);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let release=()=>{};
  let failed=false;
  function stop(){release();release=()=>{};panel.style.display='none';svg!.style.visibility='';}
  function start(){
    let renderer:THREE.WebGLRenderer;
    try {renderer=new THREE.WebGLRenderer({alpha:true,antialias:true});} catch {failed=true;return;}
    const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(38,1,.1,100), group=new THREE.Group();
    scene.add(group);renderer.setClearColor(0,0);renderer.setPixelRatio(Math.min(devicePixelRatio*1.5,2));
    renderer.domElement.style.cssText='width:100%;height:100%;display:block';panel.append(renderer.domElement);
    const colors=[0x38bdf8,0xa78bfa,0x2dd4bf,0xfbbf24,0x38bdf8];
    const points=[new THREE.Vector3(-2.65,1.25,.55),new THREE.Vector3(2.65,1.25,-.75),new THREE.Vector3(-2.65,-1.25,-.65),new THREE.Vector3(2.65,-1.25,.65),new THREE.Vector3()];
    const names=['Семья','Профессионалы','Друзья','Сообщества','Индивид'];
    const nodes:THREE.Group[]=[], labels:HTMLSpanElement[]=[], rings:THREE.Mesh[]=[], pulses:THREE.Mesh[][]=[];
    const sphere=new THREE.SphereGeometry(1,48,32);
    const ringGeo=new THREE.TorusGeometry(1,.018,8,96);
    const pulseGeo=new THREE.SphereGeometry(.09,16,12);
    points.forEach((p,i)=>{
      const color=new THREE.Color(colors[i]!);const r=i===4?.56:.36;
      const node=new THREE.Group();node.position.copy(p);group.add(node);nodes.push(node);
      const shell=new THREE.Mesh(sphere,new THREE.ShaderMaterial({uniforms:{tint:{value:color}},vertexShader:`varying vec3 n; varying vec3 v; void main(){vec4 p=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}`,fragmentShader:`uniform vec3 tint; varying vec3 n; varying vec3 v; void main(){float f=pow(1.-max(dot(normalize(n),normalize(v)),0.),2.);float l=max(dot(normalize(n),normalize(vec3(-.5,.8,1.))),0.);gl_FragColor=vec4(tint*(.18+.55*l+1.5*f)+vec3(.15)*f,1.);}`}));shell.scale.setScalar(r);node.add(shell);
      const halo=new THREE.Mesh(sphere,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{tint:{value:color}},vertexShader:`varying vec3 n;varying vec3 v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}`,fragmentShader:`uniform vec3 tint;varying vec3 n;varying vec3 v;void main(){float f=pow(1.-abs(dot(normalize(n),normalize(v))),2.);gl_FragColor=vec4(tint,f*.45);}`}));halo.scale.setScalar(r*1.22);node.add(halo);
      for(let j=0;j<(i===4?3:2);j++){const ring=new THREE.Mesh(ringGeo,new THREE.MeshBasicMaterial({color,transparent:true,opacity:.75-j*.15}));ring.scale.setScalar(r*(1.45+j*.32));ring.rotation.set(.8+j*.8,.4+j*.7,.3);node.add(ring);rings.push(ring);}
      const label=document.createElement('span');label.textContent=names[i]!;label.style.cssText='position:absolute;transform:translate(-50%,0);font:600 15px/1.2 system-ui;color:#f1f5f9;white-space:nowrap;text-shadow:0 2px 5px #000,0 0 6px #000';panel.append(label);labels.push(label);
      if(i===4)return;
      const path=new THREE.LineCurve3(p,points[4]!);
      for(const [radius,opacity] of [[.035,.85],[.075,.14]]){group.add(new THREE.Mesh(new THREE.TubeGeometry(path,16,radius!,10,false),new THREE.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:opacity!>.5})));}
      const stream:THREE.Mesh[]=[];for(let j=0;j<5;j++){const pulse=new THREE.Mesh(pulseGeo,new THREE.MeshBasicMaterial({color,transparent:true,opacity:1-j*.16}));pulse.scale.setScalar(1-j*.12);group.add(pulse);stream.push(pulse);}pulses.push(stream);
    });
    let frame=0;const begin=performance.now();
    function draw(now:number){
      try{
        const w=panel.clientWidth,h=panel.clientHeight;if(!w||!h)throw Error('Empty viewport');
        const t=reduced.matches?5:(now-begin)/1000;
        renderer.setSize(w,h,false);camera.aspect=w/h;camera.position.set(0,0,Math.max(7.5,11.8/camera.aspect));camera.lookAt(0,0,0);camera.updateProjectionMatrix();
        group.rotation.y=.23+Math.sin(t*.65)*.30;group.rotation.x=.12+Math.sin(t*.42)*.12;
        nodes.forEach((n,i)=>n.scale.setScalar(Math.max(.001,Math.min(1,(t-i*.15)*2.5))*(i===4?1+.10*Math.sin(t*4):1)));
        rings.forEach((r,i)=>{r.rotation.z=t*(i%2?.35:-.28)+i;r.rotation.y=.5+i*.4+t*.22;});
        pulses.forEach((stream,i)=>stream.forEach((p,j)=>{const f=((t*.58+i*.23)%1)-j*.035;p.visible=!reduced.matches&&t>1.4&&f>=0;p.position.lerpVectors(points[i]!,points[4]!,Math.max(0,f));}));
        adaptResolution(renderer);renderer.render(scene,camera);
        labels.forEach((l,i)=>{const p=nodes[i]!.getWorldPosition(new THREE.Vector3());p.y-=i===4?.82:.57;p.project(camera);l.style.left=`${(p.x+1)*50}%`;l.style.top=`${(1-p.y)*50}%`;l.style.opacity=t>i*.15+.4?'1':'0';});
        if(!reduced.matches)frame=requestAnimationFrame(draw);
      }catch(e){console.warn('[ReferenceGroups3D]',e);failed=true;stop();}
    }
    const lost=(e:Event)=>{e.preventDefault();failed=true;stop();};renderer.domElement.addEventListener('webglcontextlost',lost);
    const resize=new ResizeObserver(()=>{if(reduced.matches)draw(performance.now());});resize.observe(panel);
    release=()=>{cancelAnimationFrame(frame);resize.disconnect();renderer.domElement.removeEventListener('webglcontextlost',lost);const gs=new Set<THREE.BufferGeometry>(),ms=new Set<THREE.Material>();scene.traverse(o=>{if(o instanceof THREE.Mesh){gs.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])ms.add(m);}});gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());renderer.dispose();renderer.forceContextLoss();panel.replaceChildren();};
    panel.style.display='block';svg!.style.visibility='hidden';draw(begin);
  }
  function sync(){if(!slide!.classList.contains('present')||document.hidden||failed){stop();svg!.style.visibility='';return;}if(panel.style.display==='none')start();}
  const observer=new MutationObserver(sync);observer.observe(slide,{attributes:true,attributeFilter:['class']});document.addEventListener('visibilitychange',sync);sync();
  return ()=>{observer.disconnect();document.removeEventListener('visibilitychange',sync);stop();svg.style.visibility='';panel.remove();};
}
