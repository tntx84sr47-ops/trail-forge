import * as THREE from 'three';
import {createHeroAdult,disposeRig} from '../actors/hero-adult.ts';
import {defaultHeroLook,SKIN_TONES} from '../../../shared/hero-look.ts';
import {setAnimationGround} from '../actors/grounding.ts';
import {createAuthoredHeroHead,disposeAuthoredHeroHead,updateAuthoredHeroFace,blinkAuthoredHero,setHeroSurfaceFinish,setHeroAuthoredSkin,heroAuthoredSkinStatus,heroAuthoredNeckReference,heroAuthoredNeckOpening,setHeroRegionalHair,setHeroHairLOD,setHeroEyeOptics,setHeroBrowMotion,setHeroLowerFace,type HeroHairLOD} from '../render/gfx/hero-authored-head.ts';
import {mountConnectedOutfit} from '../render/gfx/hero-connected-outfit.ts';
import {mountHeroTrousers} from '../render/gfx/hero-trouser-binding.ts';
import {mountHeroUpperGarment} from '../render/gfx/hero-upper-garment-binding.ts';
import {setNeckRootFit} from '../render/gfx/hero-neck-root-binding.ts';
import {mountHeroFullBody,type HeroBodyAnchors} from '../render/gfx/hero-fullbody-binding.ts';
import {releaseActorSurfaceMaps} from '../render/gfx/actor-surface-material.ts';
import {HeroCinematicOverlay} from '../render/gfx/hero-cinematic-overlay.ts';
import {HeroIdleOverlay} from '../render/gfx/hero-idle-overlay.ts';
import {proofKinds,proofLabels,proofBlocker,proofView,splitViewport} from '../render/gfx/hero-proof-policy.mjs';
import {cumulativePlan,candidateStatus} from '../render/gfx/hero-cumulative-plan.mjs';
import {labPixelRatio,frozenFrameKey,shouldRender,summarizeFrameTimes} from '../render/gfx/hero-lab-runtime.mjs';
import {breathStep} from '../render/gfx/hero-body-life.mjs';
import {heroMotionCourse,type HeroMotionCourse} from '../render/gfx/hero-cinematic-motion.mjs';
import {heroAgeArt,heroVisualAgeAtLevel} from '../render/gfx/hero-age-art.ts';
import {makeHeroLightRig} from '../render/gfx/hero-light-rig.ts';
import {makeHeroClearing} from '../render/gfx/hero-clearing.ts';
import {shadowResolution,budgetSnapshot} from '../render/gfx/hero-review-budget.mjs';
import {reviewAngles,reviewDistance} from '../render/gfx/hero-review-camera.mjs';
import {lightPresets} from '../render/gfx/hero-light-study.mjs';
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
 let visualAge=25;
 const feet=['gear-boot-l','gear-boot-r'].map(name=>{const pivot=b.root.getObjectByName(name)?.parent;if(!pivot)throw new Error('Missing '+name);return{pivot,old:meshes(pivot)};});
 const anchors:HeroBodyAnchors={torso,oldTorso:meshes(torso),arms:[limb('gear-glove-l',false),limb('gear-glove-r',false)],legs:[limb('gear-boot-l',true),limb('gear-boot-r',true)],feet,shoeColor:look.shoeColor};
 const o:HumanSculpt={skin:SKIN_TONES[look.skin]!,hair:look.hairColor,top:look.topColor,bottom:look.bottomColor,build:look.build,female:false,age:'young'};
 const body=mountHeroFullBody(anchors,o);
 const cinematic=new HeroCinematicOverlay(torso,head,anchors.arms[0]!.upper,anchors.arms[1]!.upper);
 const idleOverlay=new HeroIdleOverlay(torso,head,anchors.arms[0]!.upper,anchors.arms[1]!.upper);
 const connected=mountConnectedOutfit(ageBody,anchors,look.topColor,look.bottomColor);
 let connectedOn=false;connected.setVisible(false);
 const upperGarment=mountHeroUpperGarment(ageBody,anchors,look.topColor,look.build);
 const trousers=mountHeroTrousers(ageBody,anchors,look.bottomColor,look.build);let trousersOn=false,trouserCorrection=false;
 function syncTrousers(on=trousersOn){const visible=on&&waistOn&&!connectedOn;body.setTrouserOverlay(visible);trousers.setVisible(visible);}
 setAnimationGround({heightAt:()=>0});
 const host=document.createElement('section');host.id='hero-proof-lab';host.style.cssText='position:fixed;inset:0;z-index:1000;box-sizing:border-box;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);background:#252e2c;color:white;font:13px system-ui;display:flex;flex-direction:column;overflow:hidden';
 const bar=document.createElement('div');bar.style.cssText='display:flex;gap:6px;padding:6px;align-items:center;overflow-x:auto;flex:0 0 auto;white-space:nowrap;touch-action:pan-x';
 const mode=document.createElement('select');for(const s of ['Full body','Face','Right hand','Clothing detail','Footwear detail','Trouser detail']){const x=document.createElement('option');x.textContent=s;mode.append(x);}
 const button=(s:string)=>{const x=document.createElement('button');x.textContent=s;return x;};const turn=button('Turn'),pause=button('Pause'),save=button('PNG'),close=button('Close'),gripButton=button('Grip: open');
 const emotion=document.createElement('select');for(const value of ['quiet','focused','effort']){const opt=document.createElement('option');opt.value=value;opt.textContent='Face: '+value;emotion.append(opt);}
 const blink=button('Blink');blink.onclick=()=>blinkAuthoredHero(authored);
 const facial=button('Face motion: on');let faceOn=true;facial.onclick=()=>{faceOn=!faceOn;facial.textContent='Face motion: '+(faceOn?'on':'off');};
 const finishButton=button('Surface: new');let newFinish=true;finishButton.onclick=()=>{newFinish=!newFinish;setHeroSurfaceFinish(authored,newFinish);finishButton.textContent='Surface: '+(newFinish?'new':'old');if(proofOn)save.disabled=true;};
 const atlasButton=button('Skin atlas: on');let atlasOn=true;
 atlasButton.onclick=()=>{atlasOn=!atlasOn;setHeroAuthoredSkin(authored,atlasOn);atlasButton.textContent='Skin atlas: '+(atlasOn?'on':'off');};
 const hairButton=button('Hair: original');let regionalHair=false;
 hairButton.onclick=()=>{regionalHair=!regionalHair;setHeroRegionalHair(authored,regionalHair);hairButton.textContent='Hair: '+(regionalHair?'regional':'original');};
 const hairLOD=document.createElement('select');for(const value of ['near','mid','far']){const opt=document.createElement('option');opt.value=value;opt.textContent='Hair LOD: '+value;hairLOD.append(opt);}
 hairLOD.onchange=()=>setHeroHairLOD(authored,hairLOD.value as HeroHairLOD);
 const opticsButton=button('Eyes: original');let opticsOn=false;
 opticsButton.onclick=()=>{opticsOn=!opticsOn;setHeroEyeOptics(authored,opticsOn);opticsButton.textContent='Eyes: '+(opticsOn?'optical':'original');};
 const browButton=button('Brows: off');let browsOn=false;
 browButton.onclick=()=>{browsOn=!browsOn;setHeroBrowMotion(authored,browsOn);browButton.textContent='Brows: '+(browsOn?'on':'off');};
 const lowerButton=button('Lower face: off');let lowerOn=false;
 lowerButton.onclick=()=>{lowerOn=!lowerOn;setHeroLowerFace(authored,lowerOn);lowerButton.textContent='Lower face: '+(lowerOn?'on':'off');};
 const lifeButton=button('Body life: off');let lifeOn=false;
 lifeButton.onclick=()=>{lifeOn=!lifeOn;lifeButton.textContent='Body life: '+(lifeOn?'on':'off');};
 const breathState={phase:0,load:0,gate:1};let breath=breathStep(breathState,0,0,'idle');
 const idleButton=button('Idle life: off');let idleOn=false;
 idleButton.onclick=()=>{idleOn=!idleOn;idleOverlay.setVisible(idleOn);idleButton.textContent='Idle life: '+(idleOn?'on':'off');};
 const proportionsButton=button('Age shape: on');let proportionsOn=true;
 proportionsButton.onclick=()=>{proportionsOn=!proportionsOn;body.setAgeBody(visualAge,proportionsOn);trousers.setAge(proportionsOn?visualAge:25);proportionsButton.textContent='Age shape: '+(proportionsOn?'on':'off');};
 const handTopologyButton=button('Hand mesh: separate');let handTopologyOn=false;
 handTopologyButton.onclick=()=>{handTopologyOn=!handTopologyOn;body.setConnectedHands(handTopologyOn);handTopologyButton.textContent='Hand mesh: '+(handTopologyOn?'connected':'separate');};
 const handFinishButton=button('Hand finish: on');let handFinishOn=true;body.setHandDetail(true);
 handFinishButton.onclick=()=>{handFinishOn=!handFinishOn;body.setHandDetail(handFinishOn);handFinishButton.textContent='Hand finish: '+(handFinishOn?'on':'off');};
 const bootFinishButton=button('Leather grain: on');let bootFinishOn=true;body.setBootDetail(true);
 bootFinishButton.onclick=()=>{bootFinishOn=!bootFinishOn;body.setBootDetail(bootFinishOn);bootFinishButton.textContent='Leather grain: '+(bootFinishOn?'on':'off');};
 const cuffButton=button('Cuff fit: on');let cuffOn=true;body.setCuffFit(true);
 cuffButton.onclick=()=>{cuffOn=!cuffOn;body.setCuffFit(cuffOn);cuffButton.textContent='Cuff fit: '+(cuffOn?'on':'off');};
 const bootsButton=button('Boots: leather');let bootsOn=true;body.setBoots(true);
 bootsButton.onclick=()=>{bootsOn=!bootsOn;body.setBoots(bootsOn);bootsButton.textContent='Boots: '+(bootsOn?'leather':'original');};
 const foldsButton=button('Joint folds: on');let foldsOn=true;body.setFolds(true);
 foldsButton.onclick=()=>{foldsOn=!foldsOn;body.setFolds(foldsOn);foldsButton.textContent='Joint folds: '+(foldsOn?'on':'off');};
 const constructionButton=button('Construction: detailed');let constructionOn=true;body.setConstruction(true);
 constructionButton.onclick=()=>{constructionOn=!constructionOn;body.setConstruction(constructionOn);constructionButton.textContent='Construction: '+(constructionOn?'detailed':'original');};
 const textileButton=button('Textiles: woven');let textileOn=true;body.setTextiles(true);
 textileButton.onclick=()=>{textileOn=!textileOn;body.setTextiles(textileOn);textileButton.textContent='Textiles: '+(textileOn?'woven':'original');};
 const postureButton=button('Torso contour: off');let postureOn=false;
 postureButton.onclick=()=>{postureOn=!postureOn;body.setPosture(postureOn);postureButton.textContent='Torso contour: '+(postureOn?'on':'off');};
 const clavicleButton=button('Clavicle: off');let clavicleOn=false;
 clavicleButton.onclick=()=>{clavicleOn=!clavicleOn;body.setClavicle(clavicleOn);clavicleButton.textContent='Clavicle: '+(clavicleOn?'on':'off');};
 const shoulderButton=button('Shoulders: rounded');let shouldersOn=true;body.setShoulderFit(true);
 shoulderButton.onclick=()=>{shouldersOn=!shouldersOn;body.setShoulderFit(shouldersOn);shoulderButton.textContent='Shoulders: '+(shouldersOn?'rounded':'original');};
 const neckShapeButton=button('Neck shape: off');let neckShapeOn=false;
 neckShapeButton.onclick=()=>{neckShapeOn=!neckShapeOn;neckShapeButton.textContent='Neck shape: '+(neckShapeOn?'on':'off');};
 const neckButton=button('Neck: matched');let neckOn=true;
 neckButton.onclick=()=>{neckOn=!neckOn;neckButton.textContent='Neck: '+(neckOn?'matched':'original');};
 const waistButton=button('Waist: fitted');let waistOn=true;body.setWaistFit(true);
 waistButton.onclick=()=>{waistOn=!waistOn;body.setWaistFit(waistOn);syncTrousers();waistButton.textContent='Waist: '+(waistOn?'fitted':'original');};
 const matchButton=button('Skin match: off');let matchOn=false;
 matchButton.onclick=()=>{matchOn=!matchOn;matchButton.textContent='Skin match: '+(matchOn?'on':'off');};
 const proofType=document.createElement('select');for(const value of proofKinds){const opt=document.createElement('option');opt.value=value;opt.textContent='Proof: '+value;proofType.append(opt);}
 const proofButton=button('A/B: off');let proofOn=false;
 const allButton=button('Art pilot: enable all');
 allButton.onclick=()=>{if(proofOn)return;for(const [on,control] of [[newFinish,finishButton],[atlasOn,atlasButton],[regionalHair,hairButton],[opticsOn,opticsButton],[browsOn,browButton],[lowerOn,lowerButton],[lifeOn,lifeButton],[idleOn,idleButton],[matchOn,matchButton],[faceOn,facial],[waistOn,waistButton],[neckOn,neckButton],[neckShapeOn,neckShapeButton],[shouldersOn,shoulderButton],[clavicleOn,clavicleButton],[postureOn,postureButton],[textileOn,textileButton],[constructionOn,constructionButton],[foldsOn,foldsButton],[bootsOn,bootsButton],[handFinishOn,handFinishButton],[bootFinishOn,bootFinishButton],[cuffOn,cuffButton],[proportionsOn,proportionsButton]] as const){if(!on)control.click();}};
 let proofCaption:string|null=null;
 const ageSelect=document.createElement('select');
 for(const [value,label] of [[-1,'Matched adult A/B · age 25'],[1,'Start L1 · age 14'],[12,'Level 12'],[25,'Level 25'],[42,'Peak L42.0'],[150,'Reverse midpoint*'],[200,'Reverse end*']] as const){
  const opt=document.createElement('option');opt.value=String(value);opt.textContent=label;ageSelect.append(opt);}
 const ageNote=document.createElement('span');
 function setAge(level:number){
  // 200 is only a demo cap so the owner can inspect the last 100 levels.
  visualAge=level===-1?25:heroVisualAgeAtLevel(level,200);const p=heroAgeArt(visualAge);
  disposeAuthoredHeroHead(authored);authored=createAuthoredHeroHead(SKIN_TONES[look.skin]!,look.hairColor,visualAge);
  ageBody.scale.set(baseScale.x*p.width,baseScale.y*p.height,baseScale.z*p.depth);body.setAgeBody(visualAge,proportionsOn);trousers.setAge(proportionsOn?visualAge:25);host.dataset.visualAge=visualAge.toFixed(1);
  authored.scale.set(p.headScale/p.width,p.headScale/p.height,p.headScale/p.depth);head.add(authored);
  authored.traverse(m=>{if(m instanceof THREE.Mesh){m.castShadow=true;m.receiveShadow=true;}});
  setHeroSurfaceFinish(authored,newFinish);setHeroRegionalHair(authored,regionalHair);setHeroHairLOD(authored,hairLOD.value as HeroHairLOD);setHeroEyeOptics(authored,opticsOn);setHeroBrowMotion(authored,browsOn);setHeroLowerFace(authored,lowerOn);setHeroAuthoredSkin(authored,atlasOn);ageNote.textContent='Age '+visualAge.toFixed(1)+(level>42?' (*demo cap 200)':'');
 }
 ageSelect.onchange=()=>setAge(Number(ageSelect.value));ageSelect.value='-1';setAge(-1);
 const trousersButton=button('Trousers: segmented');trousersButton.onclick=()=>{trousersOn=!trousersOn;syncTrousers();trousersButton.textContent='Trousers: '+(trousersOn?'continuous':'segmented');};
 const trouserCorrectionButton=button('Trouser skin: LBS');trouserCorrectionButton.onclick=()=>{trouserCorrection=!trouserCorrection;trousers.setCorrection(trouserCorrection);trouserCorrectionButton.textContent='Trouser skin: '+(trouserCorrection?'DQS':'LBS');};
 const outfitButton=button('Outfit: segmented');outfitButton.onclick=()=>{connectedOn=!connectedOn;body.setOutfitVisible(!connectedOn);connected.setVisible(connectedOn);syncTrousers();outfitButton.textContent='Outfit: '+(connectedOn?'connected pilot':'segmented');};
 const deformButton=button('Skinning: LBS');let correctedOn=false;
 deformButton.onclick=()=>{if(!connectedOn)outfitButton.click();correctedOn=!correctedOn;connected.setCorrection(correctedOn);deformButton.textContent='Skinning: '+(correctedOn?'DQS':'LBS');};
 const tailorButton=button('Tailoring: off');let tailoredOn=false;
 tailorButton.onclick=()=>{if(!connectedOn)outfitButton.click();tailoredOn=!tailoredOn;connected.setTailoring(tailoredOn);tailorButton.textContent='Tailoring: '+(tailoredOn?'on':'off');};
 const course=document.createElement('select');for(const [value,label] of [['locomotion','Start / walk / run / stop'],['turn','Turning course'],['work','Tool / craft poses'],['idle','Idle / posture review']]){const opt=document.createElement('option');opt.value=value!;opt.textContent=label!;course.append(opt);}
 const motionButton=button('Motion: baseline');let motionOn=false;
 motionButton.onclick=()=>{motionOn=!motionOn;if(!motionOn)cinematic.restore();motionButton.textContent='Motion: '+(motionOn?'cinematic':'baseline');};
 const profile=document.createElement('select');for(const value of ['economy','balanced','native']){const opt=document.createElement('option');opt.value=value;opt.textContent='Pixels: '+value;profile.append(opt);}profile.value='balanced';
 const lighting=document.createElement('select');for(const value of Object.keys(lightPresets)){const opt=document.createElement('option');opt.value=value;opt.textContent='Light: '+value;lighting.append(opt);}lighting.value='studio';
 const environment=document.createElement('select');for(const value of ['plain','clearing']){const opt=document.createElement('option');opt.value=value;opt.textContent='Scene: '+value;environment.append(opt);}
 const reviewAngle=document.createElement('select');for(const value of ['custom',...Object.keys(reviewAngles)]){const opt=document.createElement('option');opt.value=value;opt.textContent='Angle: '+value;reviewAngle.append(opt);}
 const detailPanel=document.createElement('div');detailPanel.style.cssText='display:none;flex:0 0 auto;max-height:26vh;overflow:auto;padding:6px;gap:6px;flex-wrap:wrap;align-items:center;touch-action:pan-y';
 const detailButton=button('Details');detailButton.setAttribute('aria-expanded','false');detailButton.onclick=()=>{const open=detailPanel.style.display==='none';detailPanel.style.display=open?'flex':'none';detailButton.setAttribute('aria-expanded',String(open));};
 bar.append(close,mode,ageSelect,turn,pause,allButton,proofType,proofButton,save,lighting,environment,reviewAngle,detailButton);
 detailPanel.append(course,profile,waistButton,neckButton,neckShapeButton,shoulderButton,clavicleButton,postureButton,textileButton,constructionButton,foldsButton,bootsButton,handFinishButton,handTopologyButton,bootFinishButton,cuffButton,proportionsButton,gripButton,emotion,blink,facial,finishButton,hairButton,hairLOD,opticsButton,browButton,lowerButton,lifeButton,idleButton,atlasButton,matchButton,ageNote,outfitButton,trousersButton,trouserCorrectionButton,deformButton,tailorButton,motionButton);
 for(const c of [...Array.from(bar.children),...Array.from(detailPanel.children)])if(c instanceof HTMLElement)c.style.cssText='flex:0 0 auto;min-height:36px;max-width:100%;font:inherit;';const labels=document.createElement('div');labels.style.cssText='display:flex;justify-content:space-around;padding:4px';const labelA=document.createElement('span'),labelB=document.createElement('span');labels.append(labelA,labelB);labelA.textContent='Original hero';labelB.textContent='Authored head + weighted outfit';
 const canvas=document.createElement('canvas');canvas.id='hero-proof-canvas';canvas.style.cssText='width:100%;flex:1;min-height:0;display:block';const info=document.createElement('div');info.id='hero-proof-status';info.style.cssText='padding:4px;flex:0 0 auto;overflow-x:auto;white-space:nowrap;max-height:32px';host.append(bar,detailPanel,labels,canvas,info);document.body.append(host);
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});renderer.setPixelRatio(labPixelRatio(devicePixelRatio,profile.value));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.info.autoReset=false;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 const leftLight=makeHeroLightRig(),rightLight=makeHeroLightRig(),left=leftLight.scene,right=rightLight.scene;left.add(a.root);right.add(b.root);
 let leftClearing:ReturnType<typeof makeHeroClearing>|null=null,rightClearing:ReturnType<typeof makeHeroClearing>|null=null;
 function ensureClearings(){if(!leftClearing){leftClearing=makeHeroClearing();left.add(leftClearing.root);}if(!rightClearing){rightClearing=makeHeroClearing();right.add(rightClearing.root);}}
 // Dedicated lab: allow existing visible meshes to cast and receive outdoor shadows.
 for(const root of [a.root,b.root])root.traverse(m=>{if(m instanceof THREE.Mesh){m.castShadow=true;m.receiveShadow=true;}});
 const camera=new THREE.PerspectiveCamera(35,1,.01,80);let frame=0,time=0,last=0,angle=.18,speed0=0,phase=0,stopped=false,closed=false,grip=0;
 const wrist=b.root.getObjectByName('gear-glove-r')!,baselineHead=a.root.getObjectByName('gear-hat')!.parent!,target=new THREE.Vector3(),proofTarget=new THREE.Vector3();
 let proofTargetReady=false,lastProofKey:string|null=null,lastW=0,lastH=0,lastRatio=0;
 let contextLost=false,rendered=0,skipped=0,frameTimes:number[]=[];let frameStats='warming up',lastStats=0;
 const leftFeet=['gear-boot-l','gear-boot-r'].map(n=>a.root.getObjectByName(n)!);
 const rightFeet=['gear-boot-l','gear-boot-r'].map(n=>b.root.getObjectByName(n)!);
 const footA=new THREE.Vector3(),footB=new THREE.Vector3();let footDifference=0;
 let currentAnim='idle',lastTool:string|null=null,heading=0,accel=0,yawRate=0;
 course.onchange=()=>{idleOverlay.reset();cinematic.reset();body.resetPosture();time=0;speed0=0;phase=0;};
 function draw(now:number){if(closed)return;const interval=last?now-last:0,dt=Math.min(.1,interval/1000);last=now;
 if(contextLost||document.hidden){frame=requestAnimationFrame(draw);return;}
 if(!proofOn&&!document.hidden&&interval>0&&interval<1000){frameTimes.push(interval);if(frameTimes.length>120)frameTimes.shift();}
 if(now-lastStats>1000){lastStats=now;const m=summarizeFrameTimes(frameTimes);frameStats=m?'RAF '+m.fps.toFixed(1)+' fps / p95 '+m.p95.toFixed(1)+' ms':'warming up';}
 if(!proofOn&&!stopped){
  idleOverlay.restore();cinematic.restore();time+=dt;const sample=heroMotionCourse(time,course.value as HeroMotionCourse);
  const speed=sample.speed;heading=sample.heading;currentAnim=sample.anim;
  const tool=currentAnim==='swing_axe'?'axe':currentAnim==='craft'?'hammer':null;
  for(const rig of [a,b]){rig.setAnim(currentAnim);rig.root.rotation.y=heading;rig.root.position.x+=Math.sin(heading)*speed*dt;rig.root.position.z+=Math.cos(heading)*speed*dt;if(tool!==lastTool)rig.holdTool?.(tool);rig.update(dt);}
  lastTool=tool;phase=b.poser?.phase??phase+speed*dt*5;
  const signals=cinematic.update(dt,speed,heading,phase,currentAnim,motionOn);
  accel=signals.acceleration;yawRate=signals.turn;
  footDifference=0;for(let i=0;i<2;i++){leftFeet[i]!.getWorldPosition(footA);rightFeet[i]!.getWorldPosition(footB);footDifference=Math.max(footDifference,Math.abs(footA.y-footB.y));}
  body.update(dt,speed,accel,yawRate,phase,tool?sample.grip:grip);speed0=speed;
 }else if(!proofOn)body.update(dt,0,0,0,phase,grip);
 if(!proofOn&&!stopped){breath=breathStep(breathState,dt,speed0,currentAnim);idleOverlay.update(dt,currentAnim,speed0,lastTool!==null||grip>0,breath.weight,idleOn);}
 else if(!proofOn&&grip>0)idleOverlay.reset();
 if(!proofOn&&!stopped)body.samplePosture(dt,currentAnim,speed0,accel,visualAge,lastTool!==null||grip>0);
 else if(!proofOn&&(lastTool!==null||grip>0))body.resetPosture();
 if(!proofOn)body.syncUpperVisual();
 if(!proofOn)body.setLife(head,connectedOn?0:breath.weight,lifeOn);
 if(connectedOn&&!proofOn)connected.sync();if(!proofOn)trousers.sync();
 if(faceOn&&!proofOn)updateAuthoredHeroFace(authored,dt,emotion.value as HeroFaceMode,stopped?0:speed0);
 const syncNeck=(on:boolean,normals=true,edge=true,shape=neckShapeOn)=>body.setNeckBridge(on?heroAuthoredNeckOpening(authored,torso):null,on,normals,edge,shape);
 if(!proofOn)syncNeck(neckOn);
 const w=Math.max(2,canvas.clientWidth),h0=Math.max(2,canvas.clientHeight),{half,h,rightX,aspect}=splitViewport(w,h0),ratio=labPixelRatio(devicePixelRatio,profile.value);
 if(ratio!==lastRatio){renderer.setPixelRatio(ratio);lastRatio=ratio;lastW=lastH=0;}
 if(w!==lastW||h!==lastH){renderer.setSize(w,h,false);lastW=w;lastH=h;}
 const key=frozenFrameKey({width:w,height:h,ratio,angle,kind:proofType.value,atlas:heroAuthoredSkinStatus(authored),view:mode.selectedIndex,lighting:lighting.value+'|'+environment.value+'|'+profile.value});
 if(!shouldRender(proofOn,key,lastProofKey)){skipped++;host.dataset.skipped=String(skipped);frame=requestAnimationFrame(draw);return;}
 lastProofKey=proofOn?key:null;rendered++;host.dataset.rendered=String(rendered);camera.aspect=aspect;
 const portrait=mode.selectedIndex===1,hand=mode.selectedIndex===2,clothing=mode.selectedIndex===3,footwear=mode.selectedIndex===4,trouserView=mode.selectedIndex===5;
 target.set(a.root.position.x,portrait?1.76:clothing?1.23:1.02,a.root.position.z);if(trouserView){torso.getWorldPosition(target);target.y-=.34*heroAgeArt(visualAge).height;}else if(footwear){const feet=proofOn?rightFeet:leftFeet;feet[0]!.getWorldPosition(footA);feet[1]!.getWorldPosition(footB);target.copy(footA).add(footB).multiplyScalar(.5);target.y+=.12;}else if(hand){wrist.getWorldPosition(target);target.y-=.04;}else if(portrait){(proofOn?head:baselineHead).getWorldPosition(target);}else if(proofOn){head.getWorldPosition(target);target.y*=clothing?.72:.59;}
 const shadowSize=shadowResolution(profile.value);leftLight.setShadowSize(shadowSize);rightLight.setShadowSize(shadowSize);
 leftLight.setPreset(lighting.value);rightLight.setPreset(lighting.value);leftLight.centerGround(a.root.position.x,a.root.position.z);rightLight.centerGround(b.root.position.x,b.root.position.z);host.dataset.lighting=lighting.value;
 const natural=environment.value==='clearing';leftLight.setGroundVisible(!natural);rightLight.setGroundVisible(!natural);if(natural)ensureClearings();leftClearing?.setVisible(natural);rightClearing?.setVisible(natural);if(natural){leftClearing?.center(a.root.position.x,a.root.position.z);rightClearing?.center(b.root.position.x,b.root.position.z);}host.dataset.environment=environment.value;
 if(proofOn){if(!proofTargetReady){proofTarget.copy(target);proofTargetReady=true;}target.copy(proofTarget);}
 const fullHeight=1.92*heroAgeArt(proofOn?visualAge:25).height;
 const d=trouserView?reviewDistance(1.12*heroAgeArt(visualAge).height,.76,camera.aspect,camera.fov):footwear?Math.max(.95,.78/Math.max(.35,camera.aspect)):hand?.62:portrait?1.15:clothing?1.8:reviewDistance(fullHeight,.90,camera.aspect,camera.fov);
 host.dataset.reviewAngle=reviewAngle.value;
 camera.position.set(target.x+Math.sin(angle+heading)*d,target.y+(footwear?.19:.03),target.z+Math.cos(angle+heading)*d);camera.lookAt(target);camera.updateProjectionMatrix();
 const ref=heroAuthoredNeckReference(authored),kind=proofType.value;
 const combined=proofOn&&(kind==='combined'||kind==='fullCandidate'),idleMetrics=idleOverlay.metrics();host.dataset.idleGate=String(idleMetrics.gate);
 const foldAmount=body.foldAmount();host.dataset.foldAmount=String(foldAmount);
 const blocker=proofOn?proofBlocker(kind,{atlasOn,atlasStatus:heroAuthoredSkinStatus(authored),surface:newFinish,connected:connectedOn,fitted:waistOn,foldAmount,visualAge,neckReady:kind==='neckShape'?(syncNeck(true,true,true,true)&&body.neckMetrics().strength>0):kind==='fullCandidate'?(syncNeck(true,true,true,true)&&body.neckMetrics().strength>0):kind==='neck'||kind==='neckNormals'||kind==='neckColor'||kind==='neckRoot'||kind==='combined'?syncNeck(true):true,edgeReady:kind==='neckColor'?!!heroAuthoredNeckOpening(authored,torso)?.topColors:true,rounded:shouldersOn,claviclePotential:body.clavicleMetrics().potential,postureAmount:body.postureMetrics().amount,construction:constructionOn,trousersOn,bootsOn,patternReady:body.shirtPatternMetrics().points===body.shirtPatternMetrics().expected,idleEligible:idleMetrics.eligible,idleGate:idleMetrics.gate,grip}):null;
 const proofReady=proofOn&&!blocker;
 const matched=body.setSkinReference(matchOn&&(!proofOn||kind!=='skin'&&!combined)?ref?.linear??null:null);
 let matchStatus=proofOn&&kind==='skin'?'isolated skin A/B':!matchOn?'off':matched?'active ('+ref!.samples+' samples)':'unavailable';
 const setIdleProof=(on:boolean,bodyLife=lifeOn)=>{idleOverlay.setVisible(on);body.setLife(head,connectedOn?0:breath.weight,bodyLife);if(connectedOn)connected.sync();};
 const cumulativeMetrics=()=>({trousers:trousers.metrics(),hands:body.handMetrics(),dqs:trousers.deformationMetrics(),neck:body.neckMetrics(),clavicle:body.clavicleMetrics(),posture:body.postureMetrics()});
 const applyProof=(on:boolean)=>{
  switch(kind){
   case 'hair':setHeroRegionalHair(authored,on);break;
   case 'eyes':setHeroEyeOptics(authored,on);break;
   case 'brows':setHeroBrowMotion(authored,on);break;
   case 'lower':setHeroLowerFace(authored,on);break;
   case 'proportions':body.setAgeBody(visualAge,on);break;
   case 'boots':body.setBoots(on);break;
   case 'handFinish':body.setHandDetail(on);break;
   case 'handTopology':body.setConnectedHands(on);break;
   case 'bootFinish':body.setBootDetail(on);break;
   case 'cuffFit':body.setCuffFit(on);break;
   case 'trouserDQS':syncTrousers(true);trousers.setCorrection(on);break;
   case 'folds':body.setFolds(on);break;
   case 'construction':body.setConstruction(on);break;
   case 'textiles':body.setTextiles(on);break;
   case 'shoulders':body.setShoulderFit(on);break;
   case 'neckShape':break;
   case 'neckRoot':setNeckRootFit(authored,on);upperGarment.setAge(visualAge);upperGarment.setFinish(true);upperGarment.setCuffs(true);body.setUpperOverlay(true);upperGarment.setVisible(true);break;
   case 'neckColor':break;
   case 'shoulderAnchor':body.setShoulderAnchor(on);break;
   case 'clavicle':body.setClavicle(on);break;
   case 'posture':body.setPosture(on);break;
   case 'shirtPattern':body.setShirtPattern(on);break;
   case 'upperGarment':upperGarment.setAge(visualAge);upperGarment.setCuffs(false);upperGarment.setFinish(false);body.setUpperOverlay(on);upperGarment.setVisible(on);break;
   case 'upperFinish':upperGarment.setAge(visualAge);upperGarment.setCuffs(false);upperGarment.setFinish(on);body.setUpperOverlay(true);upperGarment.setVisible(true);break;
   case 'upperCuffs':upperGarment.setAge(visualAge);upperGarment.setFinish(true);upperGarment.setCuffs(on);body.setUpperOverlay(true);upperGarment.setVisible(true);break;
   case 'trouserFit':syncTrousers(on);break;
   case 'neckNormals':break;
   case 'neck':break;
   case 'waist':body.setWaistFit(on);break;
   case 'body':body.setLife(head,connectedOn?0:breath.weight,on);break;
   case 'idle':setIdleProof(on);break;
   case 'fullCandidate':
   case 'combined': {
    const plan=cumulativePlan(kind,on);
    trousers.setVisible(false);body.setTrouserOverlay(false);trousers.setCorrection(false);
    setHeroSurfaceFinish(authored,on);setHeroAuthoredSkin(authored,on);setHeroRegionalHair(authored,on);
    setHeroEyeOptics(authored,on);setHeroBrowMotion(authored,on);setHeroLowerFace(authored,on);
    body.setWaistFit(on);body.setShoulderFit(on);body.setTextiles(on);body.setConstruction(on);body.setFolds(on);body.setBoots(on);body.setAgeBody(visualAge,on);body.setShoulderAnchor(on);body.setShirtPattern(on);body.setHandDetail(on);body.setBootDetail(on);body.setCuffFit(on);
    body.setConnectedHands(plan.connectedHands);body.setClavicle(plan.clavicle);body.setPosture(plan.posture);
    trousers.setAge(proportionsOn&&on||kind==='fullCandidate'&&on?visualAge:25);
    body.setTrouserOverlay(plan.continuousTrousers);trousers.setVisible(plan.continuousTrousers);trousers.setCorrection(plan.dualQuaternion);
    setIdleProof(on,on);trousers.sync();
    matchStatus=body.setSkinReference(on?ref?.linear??null:null)?'combined active':'combined '+(ref?'not applied':'reference unavailable');
    break;}
   default:setHeroAuthoredSkin(authored,on);
  }
  body.syncUpperVisual();upperGarment.sync();
  const neckMatched=kind==='neckRoot'?syncNeck(true,true,true,false):kind==='neckShape'?syncNeck(true,true,true,on):kind==='neckColor'?syncNeck(true,true,on):kind==='neckNormals'?syncNeck(true,on):syncNeck(kind==='neck'||combined?on:neckOn,true,kind!=='skin',combined?cumulativePlan(kind,on).neckShape:neckShapeOn);
  if((kind==='neck'||kind==='neckNormals'||kind==='neckColor'||kind==='neckShape'||kind==='neckRoot'||combined)&&on&&!neckMatched)throw Error('Neck opening outside bridge bounds');
  if(combined){const check=candidateStatus(cumulativePlan(kind,on),cumulativeMetrics());host.dataset[on?'candidateChecks':'baselineChecks']=JSON.stringify(check);if(!Object.values(check).every(Boolean))throw Error('Cumulative proof mismatch: '+JSON.stringify(check));}
 };
 const labels=proofLabels[kind]??proofLabels.skin;
 labelA.textContent=proofOn?(proofReady?labels[0]:'A/B pending · not a proof'):'Original hero';
 labelB.textContent=proofOn?(proofReady?labels[1]:blocker??'Not ready'):'Authored head + weighted outfit';
 save.disabled=true;proofCaption=null;
 renderer.info.reset();renderer.setScissorTest(false);renderer.clear();renderer.setScissorTest(true);renderer.setViewport(0,0,half,h);renderer.setScissor(0,0,half,h);
 if(proofReady){try{applyProof(false);renderer.render(right,camera);}finally{applyProof(true);}}
 else renderer.render(left,camera);
 const calls=renderer.info.render.calls,tris=renderer.info.render.triangles;
 renderer.setViewport(rightX,0,half,h);renderer.setScissor(rightX,0,half,h);
 renderer.render(right,camera);renderer.setScissorTest(false);
 host.dataset.proofSides=JSON.stringify({left:{calls,triangles:tris},right:{calls:renderer.info.render.calls-calls,triangles:renderer.info.render.triangles-tris}});
 const budget=budgetSnapshot({calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,width:canvas.width,height:canvas.height,shadowSize});host.dataset.budget=JSON.stringify(budget);host.dataset.clearingAllocated=String(!!leftClearing&&!!rightClearing);
 if(proofReady)proofCaption='Same authored hero · frozen sample · age '+visualAge.toFixed(1)+' · yaw '+((angle+heading)*180/Math.PI).toFixed(1)+'° · light '+lighting.value+' · scene '+environment.value+' · '+(combined?(kind==='fullCandidate'?'experimental full candidate':'segmented art layers')+' · hair '+hairLOD.value+' · '+matchStatus+' · idle '+(idleMetrics.eligible?'eligible':'excluded')+' · bend '+foldAmount.toFixed(2):kind==='hair'?'hair LOD '+hairLOD.value:kind==='proportions'?'local age silhouette · same stature and pose':kind==='handTopology'?'same wrist, bones and grip · shared finger web':kind==='handFinish'?'same wrist · skin relief and grip response':kind==='bootFinish'?'same geometry · leather grain':kind==='cuffFit'?'same boots · ankle-anchored trouser cuffs':kind==='trouserDQS'?'same mesh and pose · DQS vs LBS':kind==='boots'?'leather silhouette / tread / original foot anchors':kind==='folds'?'joint fold weight '+foldAmount.toFixed(2):kind==='construction'?'collar / placket / cuffs · same topology':kind==='textiles'?'linen / twill · same geometry':kind==='shoulders'?'rounded sleeve / clavicle profile · fitted outfit':kind==='neckRoot'?'same head and clothing · actual neck root contour':kind==='neckShape'?'same head attachment · bounded taper':kind==='neckColor'?'same geometry · linear boundary pigment':kind==='posture'?'same pose · local thoracic contour':kind==='clavicle'?'same torso · pose-driven upper shirt':kind==='shoulderAnchor'?'same sleeve · proximal anchoring':kind==='upperCuffs'?'same shirt · rebuilt sleeve ends and cuffs':kind==='upperFinish'?'same continuous shirt · chest profile and sewn construction':kind==='upperGarment'?'same pose · continuous torso and sleeves':kind==='shirtPattern'?'same tunic · separate placket and buttons':kind==='trouserFit'?'same belt and joints · continuous trouser surface':kind==='neckNormals'?'same geometry · edge normal continuity':kind==='neck'?'actual head boundary / neck bridge':kind==='waist'?'tucked shirt / belt · segmented outfit':kind==='body'?'breath '+breath.weight.toFixed(2)+(connectedOn?' · neck only':''):kind==='idle'?'idle gate '+idleMetrics.gate.toFixed(2)+' · sway '+idleMetrics.shift.toFixed(2):'expression '+emotion.value);
 save.disabled=proofOn&&!proofCaption;host.dataset.proofReady=String(proofReady);host.dataset.proofKind=kind;host.dataset.shirtPattern=JSON.stringify(body.shirtPatternMetrics());host.dataset.trousers=JSON.stringify(trousers.metrics());host.dataset.upperGarment=JSON.stringify(upperGarment.metrics());host.dataset.trouserDeformation=JSON.stringify(trousers.deformationMetrics());host.dataset.limbSync=JSON.stringify(body.limbSyncMetrics());host.dataset.hands=JSON.stringify(body.handMetrics());host.dataset.neckShape=JSON.stringify(body.neckMetrics());host.dataset.neckRoot=JSON.stringify(kind==='neckRoot'&&proofReady?setNeckRootFit(authored,true):null);host.dataset.clavicle=JSON.stringify(body.clavicleMetrics());host.dataset.posture=JSON.stringify(body.postureMetrics());
 const m=connected.metrics();
 info.textContent=(proofOn?'Frozen review':'Live review · '+frameStats)+' | '+budget.geometries+' geometries / '+budget.textures+' textures | shadow '+shadowSize+' | DPR '+ratio.toFixed(2)+' | '+canvas.width+'×'+canvas.height+' px | Skin match '+matchStatus+' | Atlas '+heroAuthoredSkinStatus(authored)+(proofReady?' | Frozen matched pose | '+labels[0]+' ':' | Original ')+calls+' draws / '+tris+' tris | Candidate '+(renderer.info.render.calls-calls)+' draws / '+(renderer.info.render.triangles-tris)+' tris | '+currentAnim+' '+speed0.toFixed(2)+' m/s | foot Y Δ '+(footDifference*100).toFixed(1)+' cm (socket height, not slip) | '+(motionOn?'Motion on':'Motion off')+(connectedOn?' | '+(m.tailored?'Tailored | ':'Proxy | ')+(m.correction?(m.rigid?'DQS CPU '+m.cpuMs.toFixed(2)+' ms':'LBS fallback: nonrigid transform'):'LBS'):'');frame=requestAnimationFrame(draw);}
 gripButton.onclick=()=>{grip=1-grip;gripButton.textContent=grip?'Grip: closed':'Grip: open';};
 let previousMode=0,previousStopped=false,previousAtlas=true;
 proofButton.onclick=()=>{
  proofOn=!proofOn;proofTargetReady=false;lastProofKey=null;host.dataset.proofReady='false';frameTimes=[];frameStats='warming up';proofButton.textContent='A/B: '+(proofOn?'on':'off');
  if(proofOn){previousMode=mode.selectedIndex;previousStopped=stopped;previousAtlas=atlasOn;mode.selectedIndex=proofView(proofType.value,previousMode);stopped=true;if(proofType.value==='skin'||proofType.value==='combined'||proofType.value==='fullCandidate')atlasOn=true;}
  else{setNeckRootFit(authored,false);upperGarment.setVisible(false);upperGarment.setCuffs(false);upperGarment.setFinish(false);body.setUpperOverlay(false);mode.selectedIndex=previousMode;stopped=previousStopped;atlasOn=previousAtlas;setHeroAuthoredSkin(authored,atlasOn);body.setWaistFit(waistOn);body.setShoulderFit(shouldersOn);body.setTextiles(textileOn);body.setConstruction(constructionOn);body.setFolds(foldsOn);body.setBoots(bootsOn);body.setAgeBody(visualAge,proportionsOn);body.setShoulderAnchor(true);body.setClavicle(clavicleOn);body.setPosture(postureOn);body.setShirtPattern(true);body.setHandDetail(handFinishOn);body.setConnectedHands(handTopologyOn);body.setBootDetail(bootFinishOn);body.setCuffFit(cuffOn);trousers.setAge(proportionsOn?visualAge:25);trousers.setCorrection(trouserCorrection);syncTrousers();body.setNeckBridge(neckOn?heroAuthoredNeckOpening(authored,torso):null,neckOn,true,true,neckShapeOn);setHeroSurfaceFinish(authored,newFinish);setHeroRegionalHair(authored,regionalHair);setHeroEyeOptics(authored,opticsOn);setHeroBrowMotion(authored,browsOn);setHeroLowerFace(authored,lowerOn);idleOverlay.setVisible(idleOn);body.setLife(head,connectedOn?0:breath.weight,lifeOn);if(connectedOn)connected.sync();}
  setHeroAuthoredSkin(authored,atlasOn);atlasButton.textContent='Skin atlas: '+(atlasOn?'on':'off');
  pause.textContent=stopped?'Play':'Pause';save.disabled=true;
  for(const c of [mode,pause,allButton,waistButton,neckButton,neckShapeButton,shoulderButton,clavicleButton,postureButton,textileButton,constructionButton,foldsButton,bootsButton,handFinishButton,handTopologyButton,bootFinishButton,cuffButton,proportionsButton,atlasButton,matchButton,hairButton,hairLOD,opticsButton,browButton,lowerButton,lifeButton,idleButton,proofType,finishButton,ageSelect,blink,facial,gripButton,emotion,outfitButton,trousersButton,trouserCorrectionButton,deformButton,tailorButton,course,motionButton])c.disabled=proofOn;
 };
 mode.onchange=()=>{if(mode.selectedIndex!==0){stopped=true;pause.textContent='Play';}};
 const invalidateCapture=()=>{if(proofOn){save.disabled=true;host.dataset.proofReady='false';lastProofKey=null;}};
 profile.onchange=invalidateCapture;lighting.onchange=invalidateCapture;environment.onchange=invalidateCapture;reviewAngle.onchange=()=>{if(reviewAngle.value!=='custom'){angle=reviewAngles[reviewAngle.value as keyof typeof reviewAngles];invalidateCapture();}};turn.onclick=()=>{reviewAngle.value='custom';angle+=Math.PI/6;invalidateCapture();};pause.onclick=()=>{stopped=!stopped;pause.textContent=stopped?'Play':'Pause';};
 save.onclick=()=>{
  if(contextLost||proofOn&&(save.disabled||!proofCaption))return;
  const x=document.createElement('a');
  if(proofOn){
   // Keep labels and camera metadata inside the actual exported PNG.
   const out=document.createElement('canvas'),header=72;out.width=canvas.width;out.height=canvas.height+header;
   const ctx=out.getContext('2d');if(!ctx)return;
   ctx.fillStyle='#252e2c';ctx.fillRect(0,0,out.width,header);
   ctx.fillStyle='#fff';ctx.font='bold 20px system-ui';ctx.textAlign='center';
   const labels=proofLabels[proofType.value]??proofLabels.skin;
   ctx.fillText(labels[0],out.width*.25,27,out.width*.48);ctx.fillText(labels[1],out.width*.75,27,out.width*.48);
   ctx.font='14px system-ui';ctx.fillText(proofCaption!,out.width/2,54,out.width-12);
   ctx.drawImage(canvas,0,header);
   x.href=out.toDataURL('image/png');x.download='hero-'+proofType.value+'-matched-before-after.png';
  }else{x.href=canvas.toDataURL('image/png');x.download='hero-vertical-before-after.png';}
  x.click();
 };
 const resizeObserver=new ResizeObserver(invalidateCapture);resizeObserver.observe(canvas);
 canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();contextLost=true;save.disabled=true;host.dataset.proofReady='false';lastProofKey=null;info.textContent='WebGL context lost · waiting for restore';});
 canvas.addEventListener('webglcontextrestored',()=>{contextLost=false;lastProofKey=null;lastW=lastH=lastRatio=0;});
 function finish(){if(closed)return;closed=true;resizeObserver.disconnect();cancelAnimationFrame(frame);idleOverlay.restore();cinematic.restore();upperGarment.dispose();trousers.dispose();connected.dispose();body.dispose();disposeAuthoredHeroHead(authored);disposeRig(a);disposeRig(b);setAnimationGround(undefined);releaseActorSurfaceMaps();leftClearing?.dispose();rightClearing?.dispose();leftLight.dispose();rightLight.dispose();renderer.dispose();renderer.forceContextLoss();host.remove();}
 close.onclick=finish;frame=requestAnimationFrame(draw);return finish;
}
