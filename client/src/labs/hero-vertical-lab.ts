import * as THREE from 'three';
import {frameMetrics} from './hero-frame-metrics.mjs';
import {createHeroAdult,disposeRig} from '../actors/hero-adult.ts';
import {defaultHeroLook,SKIN_TONES} from '../../../shared/hero-look.ts';
import {setAnimationGround} from '../actors/grounding.ts';
import {createAuthoredHeroHead,disposeAuthoredHeroHead,updateAuthoredHeroFace,blinkAuthoredHero,setHeroSurfaceFinish,setHeroHeadDetail} from '../render/gfx/hero-authored-head.ts';
import {mountConnectedOutfit} from '../render/gfx/hero-connected-outfit.ts';
import {mountHeroFullBody,type HeroBodyAnchors} from '../render/gfx/hero-fullbody-binding.ts';
import {releaseActorSurfaceMaps} from '../render/gfx/actor-surface-material.ts';
import {HeroCinematicOverlay} from '../render/gfx/hero-cinematic-overlay.ts';
import {heroMotionCourse,type HeroMotionCourse} from '../render/gfx/hero-cinematic-motion.mjs';
import {selectHeroDetail,heroDetailPolicy,type HeroDetailLevel,type HeroDeviceProfile,type HeroDetailState} from '../render/gfx/hero-detail-policy.mjs';
import {heroAgeArt,heroVisualAgeAtLevel} from '../render/gfx/hero-age-art.ts';
import type {HeroFaceMode} from '../render/gfx/hero-facial-performance.ts';
import type {HumanSculpt} from '../render/gfx/human-anatomy-model.ts';
/** Standalone adult hero comparison; neither factory is installed in production. */
export function mountHeroVerticalLab():()=>void{
 const look={...defaultHeroLook(),top:'long' as const,bottom:'jeans' as const,shoes:'boots' as const};
 const a=createHeroAdult(look),b=createHeroAdult(look);
 const head=b.root.getObjectByName('gear-hat')?.parent,torso=b.root.getObjectByName('gear-vest')?.parent;
 const meshes=(x:THREE.Object3D)=>x.children.filter(m=>m instanceof THREE.Mesh);
 const limb=(name:string,leg:boolean)=>{const socket=b.root.getObjectByName(name),lower=leg?socket?.parent?.parent:socket?.parent,upper=lower?.parent;
 if(!upper||!lower)throw new Error('Missing '+name);return {upper,lower,oldUpper:meshes(upper),oldLower:meshes(lower)};};
 if(!head||!torso)throw new Error('Missing hero anchors');
 for(const m of meshes(head))m.visible=false;
 for(const m of head.children)if(m.name==='hero-hair'||m.name==='hero-beard')m.visible=false;
 let authored=createAuthoredHeroHead(SKIN_TONES[look.skin]!,look.hairColor);head.add(authored);
 const ageBody=b.root.getObjectByName('hero-body')!,baseScale=ageBody.scale.clone();
 let visualAge=25,detail:HeroDetailLevel=2;
 let profile:HeroDeviceProfile='desktop';const detailState:HeroDetailState={average:0,bad:0,good:0,penalty:0};
 const feet=['gear-boot-l','gear-boot-r'].map(name=>{const pivot=b.root.getObjectByName(name)?.parent;if(!pivot)throw new Error('Missing '+name);return{pivot,old:meshes(pivot)};});
 const anchors:HeroBodyAnchors={torso,oldTorso:meshes(torso),arms:[limb('gear-glove-l',false),limb('gear-glove-r',false)],legs:[limb('gear-boot-l',true),limb('gear-boot-r',true)],feet,shoeColor:look.shoeColor};
 const o:HumanSculpt={skin:SKIN_TONES[look.skin]!,hair:look.hairColor,top:look.topColor,bottom:look.bottomColor,build:look.build,female:false,age:'young'};
 const body=mountHeroFullBody(anchors,o);
 const cinematic=new HeroCinematicOverlay(torso,head,anchors.arms[0]!.upper,anchors.arms[1]!.upper);
 const connected=mountConnectedOutfit(ageBody,anchors,look.topColor,look.bottomColor);
 let connectedOn=false;connected.setVisible(false);
 setAnimationGround({heightAt:()=>0});
 const host=document.createElement('section');host.style.cssText='position:fixed;inset:0;background:#252e2c;color:white;font:13px system-ui;display:flex;flex-direction:column';
 const bar=document.createElement('div');bar.style.cssText='display:flex;gap:8px;padding:8px;align-items:center;flex-wrap:wrap';
 const mode=document.createElement('select');for(const s of ['Full body','Face','Right hand','Clothing detail']){const x=document.createElement('option');x.textContent=s;mode.append(x);}
 const button=(s:string)=>{const x=document.createElement('button');x.textContent=s;return x;};const turn=button('Turn'),pause=button('Pause'),save=button('PNG'),close=button('Close'),gripButton=button('Grip: open');
 const emotion=document.createElement('select');for(const value of ['quiet','focused','effort']){const opt=document.createElement('option');opt.value=value;opt.textContent='Face: '+value;emotion.append(opt);}
 const blink=button('Blink');blink.onclick=()=>blinkAuthoredHero(authored);
 const facial=button('Face motion: on');let faceOn=true;facial.onclick=()=>{faceOn=!faceOn;facial.textContent='Face motion: '+(faceOn?'on':'off');};
 const finishButton=button('Surface: new');let newFinish=true;finishButton.onclick=()=>{newFinish=!newFinish;setHeroSurfaceFinish(authored,newFinish);finishButton.textContent='Surface: '+(newFinish?'new':'old');};
 const ageSelect=document.createElement('select');
 for(const [value,label] of [[1,'Start L1 · age 14'],[12,'Level 12'],[25,'Level 25'],[42,'Peak L42.0'],[150,'Reverse midpoint*'],[200,'Reverse end*']] as const){
  const opt=document.createElement('option');opt.value=String(value);opt.textContent=label;ageSelect.append(opt);}
 const ageNote=document.createElement('span');
 function setAge(level:number){
  // 200 is only a demo cap so the owner can inspect the last 100 levels.
  visualAge=heroVisualAgeAtLevel(level,200);const p=heroAgeArt(visualAge);
  disposeAuthoredHeroHead(authored);authored=createAuthoredHeroHead(SKIN_TONES[look.skin]!,look.hairColor,visualAge);
  ageBody.scale.set(baseScale.x*p.width,baseScale.y*p.height,baseScale.z*p.depth);
  authored.scale.set(p.headScale/p.width,p.headScale/p.height,p.headScale/p.depth);head.add(authored);
  setHeroSurfaceFinish(authored,newFinish);setHeroHeadDetail(authored,detail);ageNote.textContent='Age '+visualAge.toFixed(1)+(level>42?' (*demo cap 200)':'');
 }
 ageSelect.onchange=()=>setAge(Number(ageSelect.value));ageSelect.value='42';setAge(42);
 const outfitButton=button('Outfit: segmented');outfitButton.onclick=()=>{connectedOn=!connectedOn;body.setOutfitVisible(!connectedOn);connected.setVisible(connectedOn);outfitButton.textContent='Outfit: '+(connectedOn?'connected pilot':'segmented');};
 const deformButton=button('Skinning: LBS');let correctedOn=false;
 deformButton.onclick=()=>{if(!connectedOn)outfitButton.click();correctedOn=!correctedOn;deformButton.textContent='Skinning: '+(correctedOn?'DQS':'LBS');};
 const tailorButton=button('Tailoring: off');let tailoredOn=false;
 tailorButton.onclick=()=>{if(!connectedOn)outfitButton.click();tailoredOn=!tailoredOn;connected.setTailoring(tailoredOn);tailorButton.textContent='Tailoring: '+(tailoredOn?'on':'off');};
 const course=document.createElement('select');for(const [value,label] of [['locomotion','Start / walk / run / stop'],['turn','Turning course'],['work','Tool / craft poses']]){const opt=document.createElement('option');opt.value=value!;opt.textContent=label!;course.append(opt);}
 const motionButton=button('Motion: baseline');let motionOn=false;
 motionButton.onclick=()=>{motionOn=!motionOn;if(!motionOn)cinematic.restore();motionButton.textContent='Motion: '+(motionOn?'cinematic':'baseline');};
 const device=document.createElement('select');for(const [value,label] of [['desktop','M2 / desktop profile'],['phone','iPhone profile']]){const opt=document.createElement('option');opt.value=value!;opt.textContent=label!;device.append(opt);}
 const distance=document.createElement('select');for(const [value,label] of [['1','Normal distance'],['3','Mid distance'],['9','Far distance']]){const opt=document.createElement('option');opt.value=value!;opt.textContent=label!;distance.append(opt);}
 const resetDetail=()=>{detailState.average=detailState.bad=detailState.good=detailState.penalty=0;};
 const view=document.createElement('select');for(const [value,label] of [['split','Compare both'],['original','Original only'],['candidate','Candidate only']]){const opt=document.createElement('option');opt.value=value!;opt.textContent=label!;view.append(opt);}
 const resetStats=button('Reset stats'),report=button('QA JSON');
 bar.append(mode,turn,pause,gripButton,emotion,blink,facial,finishButton,ageSelect,ageNote,outfitButton,deformButton,tailorButton,course,motionButton,device,distance,view,resetStats,report,save,close);const labels=document.createElement('div');labels.style.cssText='display:flex;justify-content:space-around;padding:4px';labels.append('Original hero','Authored head + weighted outfit');
 const canvas=document.createElement('canvas');canvas.style.cssText='width:100%;flex:1;min-height:0;display:block';const info=document.createElement('div');info.style.cssText='padding:5px';host.append(bar,labels,canvas,info);document.body.append(host);
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
 function applyPixelRatio(){renderer.setPixelRatio(Math.min(devicePixelRatio||1,profile==='phone'?1.5:2));}
 applyPixelRatio();device.onchange=()=>{profile=device.value as HeroDeviceProfile;resetDetail();applyPixelRatio();};renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.info.autoReset=false;
 const scene=()=>{const s=new THREE.Scene();s.background=new THREE.Color('#404947');s.add(new THREE.HemisphereLight('#e7e7db','#776755',2));const light=new THREE.DirectionalLight('#ffe7c4',2.3);light.position.set(4,6,5);s.add(light);return s;};
 const left=scene(),right=scene();left.add(a.root);right.add(b.root);
 const camera=new THREE.PerspectiveCamera(35,1,.01,80);let frame=0,time=0,last=0,angle=.18,speed0=0,phase=0,stopped=false,closed=false,grip=0;
 const wrist=b.root.getObjectByName('gear-glove-r')!,target=new THREE.Vector3();
 const leftFeet=['gear-boot-l','gear-boot-r'].map(n=>a.root.getObjectByName(n)!);
 const rightFeet=['gear-boot-l','gear-boot-r'].map(n=>b.root.getObjectByName(n)!);
 const footA=new THREE.Vector3(),footB=new THREE.Vector3();let footDifference=0;
 let currentAnim='idle',lastTool:string|null=null,heading=0,accel=0,yawRate=0;
 course.onchange=()=>{cinematic.reset();time=0;speed0=0;phase=0;};
 const frameWindow=new Float64Array(240);let sampleCount=0,frameIndex=0,lastStats=0,effectiveDqs=false,oldW=0,oldH=0;
 let stats=frameMetrics([]),lastCalls=0,lastTris=0,originalCalls=0,originalTris=0;
 function resetMeasurement(){sampleCount=frameIndex=lastStats=0;last=0;stats=frameMetrics([]);resetDetail();}
 resetStats.onclick=resetMeasurement;bar.addEventListener('change',resetMeasurement);bar.addEventListener('click',e=>{if(e.target instanceof HTMLButtonElement&&e.target!==report&&e.target!==save&&e.target!==close)resetMeasurement();});
 document.addEventListener('visibilitychange',resetMeasurement);
 report.onclick=()=>{const payload={schema:1,profile,view:view.value,age:visualAge,level:detail,course:course.value,paused:stopped,connected:connectedOn,tailored:tailoredOn,requestedDqs:correctedOn,effectiveDqs,motion:motionOn,viewport:[canvas.clientWidth,canvas.clientHeight],dpr:renderer.getPixelRatio(),frame:frameMetrics(frameWindow.slice(0,sampleCount)),draws:{original:originalCalls,candidate:lastCalls},triangles:{original:originalTris,candidate:lastTris},rendererResources:{geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures},note:'rAF intervals, not isolated GPU times; current rolling window; hidden-tab transitions reset samples'};const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='hero-qa.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 function draw(now:number){if(closed)return;const rawMs=last?now-last:0,dt=Math.min(.1,rawMs/1000);last=now;
 if(!document.hidden&&rawMs>0&&Number.isFinite(rawMs)){frameWindow[frameIndex]=rawMs;frameIndex=(frameIndex+1)%frameWindow.length;sampleCount=Math.min(sampleCount+1,frameWindow.length);}
 if(now-lastStats>=500&&sampleCount){stats=frameMetrics(frameWindow.slice(0,sampleCount));lastStats=now;}
 if(!stopped){
  cinematic.restore();time+=dt;const sample=heroMotionCourse(time,course.value as HeroMotionCourse);
  const speed=sample.speed;heading=sample.heading;currentAnim=sample.anim;
  const tool=currentAnim==='swing_axe'?'axe':currentAnim==='craft'?'hammer':null;
  for(const rig of [a,b]){rig.setAnim(currentAnim);rig.root.rotation.y=heading;rig.root.position.x+=Math.sin(heading)*speed*dt;rig.root.position.z+=Math.cos(heading)*speed*dt;if(tool!==lastTool)rig.holdTool?.(tool);rig.update(dt);}
  lastTool=tool;phase=b.poser?.phase??phase+speed*dt*5;
  const signals=cinematic.update(dt,speed,heading,phase,currentAnim,motionOn);
  accel=signals.acceleration;yawRate=signals.turn;
  footDifference=0;for(let i=0;i<2;i++){leftFeet[i]!.getWorldPosition(footA);rightFeet[i]!.getWorldPosition(footB);footDifference=Math.max(footDifference,Math.abs(footA.y-footB.y));}
  body.update(dt,speed,accel,yawRate,phase,tool?sample.grip:grip);speed0=speed;
 }else body.update(dt,0,0,0,phase,grip);
 const w=Math.max(2,canvas.clientWidth),h=Math.max(2,canvas.clientHeight),half=view.value==='split'?Math.floor(w/2):w;if(w!==oldW||h!==oldH){renderer.setSize(w,h,false);oldW=w;oldH=h;}camera.aspect=half/h;
 const portrait=mode.selectedIndex===1,hand=mode.selectedIndex===2,clothing=mode.selectedIndex===3;
 target.set(a.root.position.x,portrait?1.76:clothing?1.23:1.02,a.root.position.z);if(hand){wrist.getWorldPosition(target);target.y-=.04;}
 const d=(hand?.62:portrait?1.15:clothing?1.8:Math.max(3.8,3.3/Math.max(.6,camera.aspect)))*Number(distance.value);
 const projectedHeight=h*1.8/(2*d*Math.tan(camera.fov*Math.PI/360));
 const next=selectHeroDetail(detail,projectedHeight,dt,rawMs,profile,detailState);
 if(next!==detail){detail=next;setHeroHeadDetail(authored,detail);}
 const policy=heroDetailPolicy(detail,profile);
 const useDqs=correctedOn&&connectedOn&&policy.allowCpuDqs;
 if(useDqs!==effectiveDqs){effectiveDqs=useDqs;connected.setCorrection(useDqs);}
 if(connectedOn)connected.sync();
 if(faceOn)updateAuthoredHeroFace(authored,dt,emotion.value as HeroFaceMode,stopped?0:speed0);
 camera.position.set(target.x+Math.sin(angle+heading)*d,target.y+.03,target.z+Math.cos(angle+heading)*d);camera.lookAt(target);camera.updateProjectionMatrix();
 renderer.info.reset();renderer.setScissorTest(true);
 if(view.value!=='candidate'){renderer.setViewport(0,0,half,h);renderer.setScissor(0,0,half,h);renderer.render(left,camera);}
 const calls=renderer.info.render.calls,tris=renderer.info.render.triangles;
 const rightX=view.value==='split'?half:0;
 renderer.setViewport(rightX,0,w-rightX,h);renderer.setScissor(rightX,0,w-rightX,h);
 if(portrait){head.getWorldPosition(target);camera.position.set(target.x+Math.sin(angle+heading)*d,target.y+.03,target.z+Math.cos(angle+heading)*d);camera.lookAt(target);}
 if(view.value!=='original')renderer.render(right,camera);renderer.setScissorTest(false);
 originalCalls=calls;originalTris=tris;lastCalls=renderer.info.render.calls-calls;lastTris=renderer.info.render.triangles-tris;
 const m=connected.metrics();
 info.textContent='Original '+calls+' draws / '+tris+' tris | Candidate '+(renderer.info.render.calls-calls)+' draws / '+(renderer.info.render.triangles-tris)+' tris | '+currentAnim+' '+speed0.toFixed(2)+' m/s | LOD '+detail+' | rAF p95 '+(stats.p95??0).toFixed(1)+' ms ('+view.value+', n='+stats.samples+', long='+stats.longFrames+') | DPR '+renderer.getPixelRatio().toFixed(1)+' | foot Y Δ '+(footDifference*100).toFixed(1)+' cm (includes age/rig) | '+(motionOn?'Motion on':'Motion off')+(connectedOn?' | '+(m.tailored?'Tailored | ':'Proxy | ')+(m.correction?(m.rigid?'DQS CPU '+m.cpuMs.toFixed(2)+' ms':'LBS fallback: nonrigid transform'):'LBS'):'');frame=requestAnimationFrame(draw);}
 gripButton.onclick=()=>{grip=1-grip;gripButton.textContent=grip?'Grip: closed':'Grip: open';};
 mode.onchange=()=>{if(mode.selectedIndex!==0){stopped=true;pause.textContent='Play';}};
 turn.onclick=()=>{angle+=Math.PI/6;};pause.onclick=()=>{stopped=!stopped;pause.textContent=stopped?'Play':'Pause';};save.onclick=()=>{const x=document.createElement('a');x.href=canvas.toDataURL('image/png');x.download='hero-vertical-before-after.png';x.click();};
 function finish(){if(closed)return;closed=true;cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',resetMeasurement);cinematic.restore();connected.dispose();body.dispose();disposeAuthoredHeroHead(authored);disposeRig(a);disposeRig(b);setAnimationGround(undefined);releaseActorSurfaceMaps();renderer.dispose();renderer.forceContextLoss();host.remove();}
 close.onclick=finish;frame=requestAnimationFrame(draw);return finish;
}
