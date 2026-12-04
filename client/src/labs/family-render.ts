import * as THREE from 'three';
import {createHeroStylized,createAdamCompanion,type CharacterRig,type HeroTextures,type AdamTextures} from '../actors/character';
import {initAssetLoader,loadTexture} from '../assets/loader';
import {withFamilyRenderSearch,familyRenderReport} from '../render/gfx/family-render';
import {destroyFamily,familyVisibleStats,verifyFamilyFactories,verifyFamilySkin} from './family-render-check';

export function mountFamilyRenderLab(){
  const canvas=document.querySelector<HTMLCanvasElement>('#game-canvas');
  if(!canvas)throw Error('missing game canvas');
  const ui=document.querySelector<HTMLElement>('#ui-root');if(ui)ui.hidden=true;
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true});
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));initAssetLoader(renderer);
  const scene=new THREE.Scene();scene.background=new THREE.Color('#626f78');
  scene.add(new THREE.HemisphereLight('#fff3da','#34404e',2.1));
  const light=new THREE.DirectionalLight('#ffe1c0',2.8);light.position.set(3,6,5);scene.add(light);
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(30,30),new THREE.MeshStandardMaterial({color:'#777d70',roughness:1}));
  ground.rotation.x=-Math.PI/2;scene.add(ground);
  const cam=new THREE.PerspectiveCamera(43,1,.05,100);
  let distance=5,angle=0,mode='',anim='idle',carried=false,disposed=false,raf=0;
  const modes=['','?familylod=low','?familylod=medium','?familylod=high','?familylod=batch'];
  let rigs:CharacterRig[]=[];let heroTextures:HeroTextures|undefined,adamTextures:AdamTextures|undefined;
  const panel=document.createElement('div');panel.style.cssText='position:fixed;z-index:9999;top:5px;left:5px;right:5px;background:#161c23e8;color:white;padding:7px;font:12px system-ui;display:flex;gap:5px;flex-wrap:wrap;align-items:center';
  document.body.append(panel);
  const status=document.createElement('div');status.style.cssText='flex-basis:100%;white-space:pre-wrap';
  const button=(name:string,run:()=>void)=>{const b=document.createElement('button');b.textContent=name;b.style.minHeight='32px';b.onclick=run;panel.append(b);return b;};
  let frames:number[]=[],last=0,stamp=0;
  function clear(){for(const r of rigs)destroyFamily(r);rigs=[];}
  function build(){clear();rigs=withFamilyRenderSearch(mode,()=>[createHeroStylized(heroTextures),createAdamCompanion(adamTextures)]);
    rigs.forEach((r,i)=>{r.root.position.set(i? .7:-.7,0,0);r.setAnim(anim);r.setCarried?.(i===1&&carried);scene.add(r.root);});
    frames=[];last=0;
  }
  const modeButton=button('Baseline',()=>{mode=modes[(modes.indexOf(mode)+1)%modes.length]!;modeButton.textContent=mode||'Baseline';build();});
  const animButton=button('idle',()=>{const a=['idle','walk','talk','work','jump','crouch'];anim=a[(a.indexOf(anim)+1)%a.length]!;animButton.textContent=anim;for(const r of rigs)r.setAnim(anim);});
  button('Rotate',()=>{angle+=Math.PI/4;});
  button('Near / far',()=>{distance=distance===5?10:distance===10?20:5;});
  button('Carry',()=>{carried=!carried;rigs[1]?.setCarried?.(carried);});
  const textureButton=button('Actual textures',()=>{
    textureButton.disabled=true;
    const tex=(file:string)=>loadTexture('./assets/characters/'+file,{priority:'core'});
    void Promise.all(['jacqueline-portrait.png','jacqueline-shirt.jpg','jacqueline-jeans.jpg','jacqueline-cast.jpg','adam-portrait.png','companion-tee.jpg','companion-trousers.jpg'].map(tex)).then(([face,shirt,jeans,cast,adamFace,adamShirt,pants])=>{
      if(disposed)return;
      heroTextures={face:face!,shirt:shirt!,jeans:jeans!,cast:cast!};adamTextures={face:adamFace!,shirt:adamShirt!,pants:pants!};
      textureButton.textContent='Actual textures loaded';build();
    }).catch(e=>{if(disposed)return;textureButton.disabled=false;textureButton.textContent='Retry textures';console.warn(e);});
  });
  const verify=button('Run checks',()=>{try{const result={skin:verifyFamilySkin(),factories:verifyFamilyFactories()};verify.textContent='Checks PASS';console.info('FAMILY CHECK',result);}catch(e){verify.textContent='Checks FAIL';console.error(e);}});
  panel.append(status);
  const resize=()=>{renderer.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/Math.max(1,innerHeight);cam.updateProjectionMatrix();};
  addEventListener('resize',resize);resize();build();
  function frame(now:number){
    if(disposed)return;
    const dt=last?Math.min(.05,(now-last)/1000):1/60;if(last){frames.push(now-last);if(frames.length>180)frames.shift();}last=now;
    cam.position.set(Math.sin(angle)*distance,2.05,Math.cos(angle)*distance);cam.lookAt(0,1,0);
    for(const r of rigs)r.update(dt,cam);
    renderer.render(scene,cam);
    if(now-stamp>500){stamp=now;const sorted=frames.slice().sort((a,b)=>a-b);const p95=sorted[Math.max(0,Math.ceil(sorted.length*.95)-1)]??0;
      const lines=rigs.map(r=>{const s=familyVisibleStats(r.root),p=familyRenderReport(r.root);return r.id+': '+s.meshes+' meshes / '+s.triangles+' tris'+(mode&&!p?' (hook missing)':'');});
      status.textContent=lines.join(' | ')+'\nActual scene: '+renderer.info.render.calls+' calls / '+renderer.info.render.triangles+' tris | frame p95 '+p95.toFixed(1)+' ms';
    }
    raf=requestAnimationFrame(frame);
  }
  raf=requestAnimationFrame(frame);
  return ()=>{if(disposed)return;disposed=true;cancelAnimationFrame(raf);removeEventListener('resize',resize);clear();ground.geometry.dispose();ground.material.dispose();renderer.dispose();panel.remove();if(ui)ui.hidden=false;};
}
