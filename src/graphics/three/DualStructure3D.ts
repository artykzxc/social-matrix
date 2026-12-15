import { adaptResolution } from './AdaptiveResolution';
import * as THREE from 'three';

export function mountDualStructure3D(): () => void {
  const slide = document.querySelector<HTMLElement>('section[data-title="Формальные и неформальные группы"]');
  if (!slide) return () => {};
  const svgs = Array.from(slide.querySelectorAll<SVGSVGElement>('svg.matrix-diagram'));
  if (svgs.length !== 2) return () => {};
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const panels = svgs.map(svg => {
    const host = document.createElement('div');
    host.style.cssText='position:relative;width:100%;height:200px;flex:none;display:none;overflow:hidden;pointer-events:none';
    svg.after(host); return host;
  });
  let renderer: THREE.WebGLRenderer;
  try { renderer = new THREE.WebGLRenderer({alpha:true,antialias:true}); }
  catch { panels.forEach(p=>p.remove()); return () => {}; }
  renderer.setPixelRatio(Math.min(Math.max(devicePixelRatio,1.5),2));
  renderer.setClearColor(0x000000,0);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xcdeaff,0x202040,2.0));
  for(const [x,y,z,c] of [[-4,5,6,0xffffff],[4,1,-5,0x65baff]]) {
    const light=new THREE.DirectionalLight(c!,3); light.position.set(x!,y!,z!);scene.add(light);
  }
  const camera=new THREE.PerspectiveCamera(38,2,.1,100);
  const groups=[new THREE.Group(),new THREE.Group()]; groups.forEach(g=>scene.add(g));
  const V=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);
  const positions=[ [V(0,1.15,0),V(-1.55,0,0),V(1.55,0,0),V(-2.2,-1.05,.45),V(-.9,-1.05,-.45),V(.9,-1.05,-.45),V(2.2,-1.05,.45)], [V(-1.8,.65,.95),V(0,1.15,-.95),V(1.8,.55,.75),V(1.1,-1,-.85),V(-1.05,-1,.95),V(0,0,.15)] ];
  const pairs=[[[0,1],[0,2],[1,3],[1,4],[2,5],[2,6]],[[0,1],[1,2],[2,3],[3,4],[4,0],[0,3],[1,4],[2,4],[1,3],[5,0],[5,2],[5,4]]];
  const nodes:THREE.Mesh[][]=[[],[]], edges:THREE.Mesh[][]=[[],[]], pulses:THREE.Mesh[][]=[[],[]];
  const labels:HTMLSpanElement[]=[];
  const canvases=panels.map(p=>{const c=document.createElement('canvas');c.style.cssText='width:100%;height:100%;display:block';p.append(c);return c;});
  const contexts=canvases.map(c=>c.getContext('2d'));
  const sphere=new THREE.SphereGeometry(.33,48,32);
  const rim = (color:number) => new THREE.ShaderMaterial({
    uniforms:{ tint:{value:new THREE.Color(color)} },
    vertexShader:`varying vec3 n; varying vec3 v; void main(){vec4 p=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}`,
    fragmentShader:`uniform vec3 tint; varying vec3 n; varying vec3 v; void main(){float f=pow(1.-abs(dot(normalize(n),normalize(v))),2.2);gl_FragColor=vec4(tint*(.35+f*1.4),f*.8);}`,
    transparent:true, blending:THREE.AdditiveBlending,depthWrite:false
  });
  const trails:THREE.Mesh[][]=[[],[]];
  const box=new THREE.BoxGeometry(1.12,.48,.65);
  const pulseGeo=new THREE.SphereGeometry(.095,16,12);
  groups.forEach((g,k)=>{
    const pts=positions[k]!;
    pts.forEach((p,i)=>{
      const color=k===0?0x38bdf8:i===5?0x2dd4bf:0x9464ff;
      const mesh=new THREE.Mesh(k===0&&i<3?box:sphere,new THREE.MeshStandardMaterial({color:new THREE.Color(color).multiplyScalar(.25),metalness:.15,roughness:.48,emissive:color,emissiveIntensity:.28}));
      mesh.position.copy(p);g.add(mesh);nodes[k]!.push(mesh);
      const shell=new THREE.Mesh(mesh.geometry,rim(color));shell.scale.setScalar(1.035);mesh.add(shell);
      if(k===0&&i<3){
        const outline=new THREE.LineSegments(new THREE.EdgesGeometry(box),new THREE.LineBasicMaterial({color,transparent:true,opacity:.95}));mesh.add(outline);
      } else {
        const core=new THREE.Mesh(new THREE.SphereGeometry(.16,24,16),new THREE.MeshBasicMaterial({color}));
        core.position.z=.29;mesh.add(core);
        const ring=new THREE.Mesh(new THREE.TorusGeometry(.43,.012,8,64),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.65}));ring.rotation.x=.9;mesh.add(ring);
      }
    });
    pairs[k]!.forEach(([a,b])=>{
      const color=k===0?0x38bdf8:a===5?0x2dd4bf:0x9464ff;
      const path=new THREE.LineCurve3(pts[a!]!,pts[b!]!);
      const edge=new THREE.Mesh(new THREE.TubeGeometry(path,12,.047,12,false),new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:1.05,roughness:.4}));g.add(edge);edges[k]!.push(edge);
      const pulse=new THREE.Mesh(pulseGeo,new THREE.MeshBasicMaterial({color}));g.add(pulse);pulses[k]!.push(pulse);
      const trail=new THREE.Mesh(new THREE.CylinderGeometry(.018,.065,1,12),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.65,depthWrite:false}));g.add(trail);trails[k]!.push(trail);
    });
  });
  ['Руководитель','Отдел A','Отдел B'].forEach(text=>{const label=document.createElement('span');label.textContent=text;label.style.cssText='position:absolute;transform:translate(-50%,-50%);font-size:12px;font-weight:700;color:white;text-shadow:0 1px 4px #000,0 0 4px #000;white-space:nowrap';panels[0]!.append(label);labels.push(label);});
  let frame=0,active=false,failed=false,start=0;
  function stop(){active=false;cancelAnimationFrame(frame);panels.forEach(p=>p.style.display='none');svgs.forEach(s=>s.style.display='');}
  function draw(now:number){
    if(!active)return;
    try {
      const t=reduced.matches?10:(now-start)/1000;
      const adaptiveRatio=adaptResolution(renderer);
      groups.forEach((g,k)=>{
        groups.forEach((other,j)=>other.visible=j===k);
        const host=panels[k]!,canvas=canvases[k]!,ctx=contexts[k];
        const w=host.clientWidth,h=host.clientHeight;if(!w||!h||!ctx)throw Error('Canvas unavailable');
        const ratio=adaptiveRatio;const pw=Math.round(w*ratio),ph=Math.round(h*ratio);
        if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;}
        renderer.setSize(w,h,false);camera.aspect=w/h;camera.position.set(0,0,Math.max(5.25,10.2/camera.aspect));camera.lookAt(0,0,0);camera.updateProjectionMatrix();
        g.rotation.y=reduced.matches?.35:(k===0?.34+Math.sin(t*.65)*.28:Math.sin(t*.48)*.95);g.rotation.x=k===0?.20:.28;
        nodes[k]!.forEach((n,i)=>n.scale.setScalar(Math.max(.001,Math.min(1,(t-i*.18)*3))));
        edges[k]!.forEach((e,i)=>e.visible=t>.45+i*.13);
        pulses[k]!.forEach((p,i)=>{const [a,b]=pairs[k]![i]!;p.visible=!reduced.matches&&t>2.1;const u=(t*.48+i*.23)%1; const from=positions[k]![a!]!,to=positions[k]![b!]!;p.position.lerpVectors(from,to,u);const tail=from.clone().lerp(to,Math.max(0,u-.19));const trail=trails[k]![i]!;trail.visible=p.visible;trail.position.copy(tail).lerp(p.position,.5);const dir=p.position.clone().sub(tail);trail.scale.y=Math.max(.001,dir.length());if(dir.lengthSq()>1e-8)trail.quaternion.setFromUnitVectors(V(0,1,0),dir.normalize());});
        renderer.render(scene,camera);ctx.clearRect(0,0,pw,ph);ctx.drawImage(renderer.domElement,0,0,pw,ph);
        if(k===0)labels.forEach((label,i)=>{const p=nodes[0]![i]!.getWorldPosition(new THREE.Vector3()).project(camera);label.style.left=`${(p.x+1)*50}%`;label.style.top=`${(1-p.y)*50}%`;label.style.opacity=t>i*.18+.25?'1':'0';});
      });
      if(!reduced.matches)frame=requestAnimationFrame(draw);
    } catch(error){console.warn('[DualStructure3D]',error);failed=true;stop();}
  }
  function sync(){if(!slide!.classList.contains('present')||document.hidden||failed){stop();return;}if(active)return;active=true;start=performance.now();panels.forEach(p=>p.style.display='block');svgs.forEach(s=>s.style.display='none');draw(start);}
  const observer=new MutationObserver(sync);observer.observe(slide,{attributes:true,attributeFilter:['class']});
  const ro=new ResizeObserver(()=>{if(active&&reduced.matches)draw(performance.now());});panels.forEach(p=>ro.observe(p));
  const lost=(e:Event)=>{e.preventDefault();failed=true;stop();};renderer.domElement.addEventListener('webglcontextlost',lost);document.addEventListener('visibilitychange',sync);sync();
  return ()=>{stop();observer.disconnect();ro.disconnect();document.removeEventListener('visibilitychange',sync);renderer.domElement.removeEventListener('webglcontextlost',lost);const geo=new Set<THREE.BufferGeometry>(),mat=new Set<THREE.Material>();scene.traverse(o=>{if(o instanceof THREE.Mesh || o instanceof THREE.LineSegments){geo.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])mat.add(m);}});geo.forEach(g=>g.dispose());mat.forEach(m=>m.dispose());renderer.dispose();renderer.forceContextLoss();panels.forEach(p=>p.remove());};
}
