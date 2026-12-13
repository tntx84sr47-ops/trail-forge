/**
 * LEAD (owner 2026-12-10: "integrate everything ChatGPT made"): ChatGPT's full-body hero pilot (render/gfx/hero-fullbody-binding
 * mountHeroFullBody: clothed tunic + pelvis + neck, weighted arms and legs, articulated hands, boots with soles) on the live adult
 * hero rig (hero-adult.ts), the same anchors the hero lab uses. The pilot draws the long-sleeve outfit; LEAD added tee (short
 * sleeves), vest (bare arms) and shorts by painting the sculpted limb below a cut height with skin (hero-fullbody-model), so every
 * look gets the body; boots are replaced only for the boots look. The sculpted face and hair are
 * mounted for every look and follow the creator's hair style / colour, skin, gender and build (the beard stays the legacy one).
 * Old meshes are hidden, not removed. Also used by the start-screen preview. Off with ?heroart=0.
 */
import * as THREE from 'three';
import type { CharacterRig } from './character.ts';
import { SKIN_TONES, type HeroLook } from '@shared/hero-look.ts';
import { mountHeroFullBody, type HeroBodyAnchors } from '../render/gfx/hero-fullbody-binding.ts';
import type { HumanSculpt } from '../render/gfx/human-anatomy-model.ts';
import { artDetail, artLite } from './art-lite.ts';
import { sampleHeroMotion } from './hero-motion-continuity.mjs';
import { SecondaryArtMotion } from '../render/gfx/secondary-motion.ts';
import { sculptedFaceGroup, disposeAnatomy } from '../render/gfx/anatomy-mesh.ts';
import { wantsAuthoredLiveHead, wantsTailoredLiveOutfit } from './hero-live-head-policy.mjs';
import { hasVisibleHeldMesh, heroLiveAction, wantsLiveAction, type HeroLiveAction } from './hero-live-action.mjs';
import { wantsHeroSurface } from './hero-live-surface-policy.mjs';
import { installLiveSkinMaterials } from './hero-live-surface.ts';
import { clearActorCameraFade } from '../render/gfx/companion-camera-fade.ts';

const on = () => typeof location === 'undefined' || !/[?&](heroart=0|herov2=)/.test(location.search); // ==== LEAD ==== ?herov2= (Blender hero) replaces the ChatGPT body pilot
export const heroArtStats = { mounted: 0, heads: 0, skipped: '', bagSwing: 0, ms: 0, authoredHeads: 0, authoredActive: 0, authoredError: '', tailoredMounts: 0, tailoredActive: 0, tailoredError: '', actionMode: 'quiet', gripLeft: 0, gripRight: 0, actionFrames: 0, motionRebases: 0, motionLastRebase: null as {speed:number;accel:number;turn:number;distance:number;dt:number}|null, surfaceMounts: 0, surfaceMeshes: 0, surfaceSkinTriangles: 0, surfaceError: '', regionalHairMounts: 0, regionalHairActive: 0, regionalHairError: '', regionalCapTriangles: 0, regionalGroomTriangles: 0, neckActive: 0, neckUpdates: 0, neckFallbacks: 0, neckTriangles: 0, neckEdgeError: 0, neckMs: 0, neckError: '', neckRootActive: 0, neckRootWidth: 0, neckRootOriginalWidth: 0, neckRootMoved: 0, neckRootError: '', neckAnatomyStrength: 0, upperActive: 0, upperMounts: 0, upperVertices: 0, upperTriangles: 0, upperBones: 0, upperCuffTriangles: 0, upperPatternVertices: 0, upperCollarVertices: 0, upperError: '', upperMotionActive: 0, upperMotionChanged: 0, upperMotionDelta: 0, upperMotionFrames: 0, upperMotionWeights: [0,0,0,0], lowerActive: 0, lowerFootwear: [] as {socket:string;worn:string[];baseVisible:boolean[]}[], lowerMounts: 0, lowerVertices: 0, lowerTriangles: 0, lowerBones: 0, lowerWaist: 0, lowerAnkleFit: false, lowerBootMeshes: 0, lowerBootTriangles: 0, lowerError: '', lowerBeltTriangles: 0, lowerDqs: false, lowerDqsRigid: false, lowerDqsUpdates: 0, lowerDqsMs: 0, atlasActive: 0, atlasStatus: 'off', atlasSamples: 0, atlasEdgeCount: 0, atlasColorEdgeError: 0, atlasError: '', eyeOpticsActive: 0, eyeVertices: 0, eyeTriangles: 0, eyeLashTriangles: 0, eyeFrames: 0, eyeTargetError: 0, eyeError: '' };
if (typeof window !== 'undefined') (window as unknown as { __tfHeroArt?: unknown }).__tfHeroArt = heroArtStats;

type AuthoredHead = { update: (dt: number, speed: number, mode: HeroLiveAction['mode']) => void; dispose: () => void };
type TailoredOutfit = { sync: (dt?:number,anim?:string,speed?:number,accel?:number,contact?:boolean) => void; dispose: () => void };
type Art = { active: boolean; root: THREE.Object3D; surface?: ReturnType<typeof installLiveSkinMaterials>; action?: { right?: THREE.Object3D; left?: THREE.Object3D }; authored?: AuthoredHead; tailored?: TailoredOutfit; body?: ReturnType<typeof mountHeroFullBody>; head?: () => void; sec?: SecondaryArtMotion; bag?: THREE.Object3D; look?: HeroLook; lite?: boolean; px: number; pz: number; speed: number; yaw: number };

/** Supported look of the pilot. */
export function heroArtSupports(_look: HeroLook): boolean {
  return true; // tee / long / vest, jeans / cargo / shorts; boots are replaced only for the boots look (sneakers and sandals stay)
}

const meshes = (x: THREE.Object3D) => x.children.filter((m) => m instanceof THREE.Mesh);

/** The sculpted face and hair (anatomy-mesh sculptedFaceGroup) follow the creator's hair style and colour, skin, gender and build.
 *  The legacy beard stays (the sculpt has none); a bun keeps the legacy hair. Old head meshes are hidden, not removed. */
function mountHead(root: THREE.Object3D, look: HeroLook) {
  const head = root.getObjectByName('gear-hat')?.parent;
  if (!head) throw new Error('head');
  const o: HumanSculpt = { skin: SKIN_TONES[look.skin] ?? SKIN_TONES[1]!, hair: look.hairColor, top: look.topColor, bottom: look.bottomColor, build: look.build, female: look.gender === 'female', age: 'young', hairStyle: look.hairStyle, beard: look.beard };
  const hidden: THREE.Object3D[] = [];
  for (const c of head.children) if (c instanceof THREE.Mesh && !c.name && c.visible) { c.visible = false; hidden.push(c); }
  const replaceHair = look.hairStyle !== 'bun';
  if (replaceHair) for (const c of head.children) if (c.name === 'hero-hair' && c.visible) { c.visible = false; hidden.push(c); }
  try {
    const face = sculptedFaceGroup(o, artDetail(), '#56463c', replaceHair);
    face.traverse((m) => { m.userData.noRigBatch = true; });
    head.add(face);
    return { head, face, dispose: () => { disposeAnatomy(face); face.removeFromParent(); for (const h of hidden) h.visible = true; } };
  } catch (error) {
    for (const h of hidden) h.visible = true;
    throw error;
  }
}

/** Review-only: keep the existing face until the authored module and geometry are ready.
 * Never replace a different creator hairstyle, beard, gender or low-detail head.
 * The asynchronous request is owned by the exact rig mount, not the global hero. */
function requestAuthoredHead(art: Art, mounted: ReturnType<typeof mountHead>, look: HeroLook): void {
  if (typeof location === 'undefined' || !wantsAuthoredLiveHead(location.search, look, artLite())) return;
  const flags = new URLSearchParams(location.search);
  const neckRequested = flags.get('heroneck') === 'bridge';
  const rootRequested=neckRequested&&flags.get('heroneckroot')==='fit';
  const anatomyRequested=neckRequested&&flags.get('heronecktaper')==='1';
  const regionalRequested = flags.get('herohair') === 'regional';
  // Single adult reference atlas is not a palette-aware texture. Never override other creator skin choices.
  const atlasRequested = flags.get('heroskin') === 'atlas' && neckRequested && look.skin === 1;
  void Promise.all([import('../render/gfx/hero-authored-head.ts'), neckRequested
    ? import('./hero-live-neck-bridge.ts').catch((error: unknown) => {
      if (art.active) heroArtStats.neckError = String(error);
      return null;
    }) : Promise.resolve(null), regionalRequested
    ? import('./hero-live-regional-hair.ts').catch((error: unknown) => {
      if (art.active) heroArtStats.regionalHairError = String(error);
      return null;
    }) : Promise.resolve(null), atlasRequested
    ? import('../render/gfx/hero-skin-atlas.ts').catch((error: unknown) => {
      if (art.active) heroArtStats.atlasError = String(error);
      return null;
    }) : Promise.resolve(null), rootRequested
    ? import('../render/gfx/hero-neck-root-binding.ts').catch((error:unknown)=>{if(art.active)heroArtStats.neckRootError=String(error);return null;})
    : Promise.resolve(null)]).then(([mod, neckModule, regional, atlasModule, rootMod]) => {
    if (!art.active || artLite()) return;
    clearActorCameraFade(art.root);
    const eyeRequested=flags.get('heroeyes')==='optics';
    // Preserve the original head for every other request.
    let face:THREE.Group;
    try {face=mod.createAuthoredHeroHead(SKIN_TONES[look.skin] ?? SKIN_TONES[1]!,look.hairColor,25,eyeRequested);}
    catch(error){if(!eyeRequested)throw error;heroArtStats.eyeError=String(error);face=mod.createAuthoredHeroHead(SKIN_TONES[look.skin] ?? SKIN_TONES[1]!,look.hairColor,25);}
    const optics=mod.heroLiveEyeMetrics(face);
    const syncEyes=()=>{const m=mod.heroLiveEyeMetrics(face);if(m){heroArtStats.eyeVertices=m.vertices;heroArtStats.eyeTriangles=m.triangles;heroArtStats.eyeLashTriangles=m.lashTriangles;heroArtStats.eyeFrames=m.frames;heroArtStats.eyeTargetError=m.targetError;}};
    let hairFit: {capTriangles:number;groomTriangles:number}|undefined;
    if (regional) {
      try { hairFit = regional.installRegionalLiveHair(face, look.hairColor, 25); }
      catch (error) { heroArtStats.regionalHairError = String(error); }
    }
    try {
      face.traverse((m) => { m.userData.noRigBatch = true; });
      mounted.head.add(face);
    } catch (error) {
      mod.disposeAuthoredHeroHead(face);
      throw error;
    }
    let bridge: ReturnType<NonNullable<typeof neckModule>['installLiveNeckBridge']>|undefined;
    let wasActive=false,updates=0,fallbacks=0,rootFit=false;
    if(neckModule&&art.body){
      try{
        if(rootMod){
          const f=rootMod.setNeckRootFit(face,true);
          if(!f||!f.enabled||!Number.isFinite(f.width)||f.originalWidth<=0||Math.abs(f.width/f.originalWidth-.76)>1e-5)throw Error('invalid root fit');
          rootFit=true;heroArtStats.neckRootWidth=f.width;heroArtStats.neckRootOriginalWidth=f.originalWidth;heroArtStats.neckRootMoved=f.changed;
        }
        bridge=neckModule.installLiveNeckBridge(face,art.body.neck,anatomyRequested);
        bridge.sync();
        if(!bridge.metrics.active)throw Error('initial neck bridge fit failed');
      }catch(error){
        bridge?.dispose();bridge=undefined;rootMod?.setNeckRootFit(face,false);rootFit=false;
        heroArtStats.neckRootError=String(error);
        try{bridge=neckModule.installLiveNeckBridge(face,art.body.neck);}
        catch(error){heroArtStats.neckError=String(error);}
      }
    }
    let atlas:InstanceType<NonNullable<typeof atlasModule>['HeroSkinAtlas']>|undefined;
    let atlasActive=false,atlasRejected=false;
    if(atlasModule&&bridge){
      const head=face.getObjectByName('authored-head');
      if(head instanceof THREE.Mesh&&head.material instanceof THREE.MeshStandardMaterial){
        try{atlas=new atlasModule.HeroSkinAtlas(head.material);atlas.setEnabled(true);heroArtStats.atlasStatus='loading';}
        catch(error){heroArtStats.atlasError=String(error);atlas?.dispose();atlas=undefined;}
      }
    }
    const syncNeck=()=>{
      if(!bridge)return;
      let edge:number[][]|null=null;
      if(atlas&&!atlasRejected){
        const status=atlas.status;heroArtStats.atlasStatus=status;
        if(status==='ready'){
          edge=atlas.edgeColors;
          const ref=atlas.neckReference;
          if(!edge||edge.length!==46||!ref){
            clearActorCameraFade(art.root);atlas.setEnabled(false);atlasRejected=true;edge=null;
            heroArtStats.atlasStatus='rejected';heroArtStats.atlasError='invalid atlas neck samples';
          }else if(!atlasActive){
            clearActorCameraFade(art.root);atlasActive=true;heroArtStats.atlasActive++;
            heroArtStats.atlasSamples=ref.samples;heroArtStats.atlasEdgeCount=edge.length;
          }
        }else if(status==='failed'){heroArtStats.atlasError='atlas decode failed';}
      }
      bridge.sync(edge);let m=bridge.metrics;
      if(rootFit&&!m.active&&neckModule&&art.body){
        clearActorCameraFade(art.root);bridge.dispose();rootMod?.setNeckRootFit(face,false);rootFit=false;heroArtStats.neckRootActive--;heroArtStats.neckRootError='dynamic fit rejected';
        bridge=neckModule.installLiveNeckBridge(face,art.body.neck);bridge.sync(edge);m=bridge.metrics;updates=0;fallbacks=0;
      }
      heroArtStats.neckAnatomyStrength=m.anatomyStrength;
      heroArtStats.atlasColorEdgeError=m.colorEdgeError;
      if(m.active!==wasActive){heroArtStats.neckActive+=m.active?1:-1;wasActive=m.active;}
      heroArtStats.neckUpdates+=m.updates-updates;updates=m.updates;
      heroArtStats.neckFallbacks+=m.fallbacks-fallbacks;fallbacks=m.fallbacks;
      heroArtStats.neckTriangles=m.triangles;heroArtStats.neckEdgeError=m.edgeError;heroArtStats.neckMs=m.ms;
      if(m.error)heroArtStats.neckError=m.error;
    };
    if(rootFit)heroArtStats.neckRootActive++;
    syncNeck();syncEyes();
    mounted.face.visible = false;
    art.authored = {
      update: (dt, speed, mode) => {mod.updateAuthoredHeroFace(face, dt, mode, speed);syncEyes();syncNeck();},
      dispose: () => {
        try {
          clearActorCameraFade(art.root);
          try { if(atlas){atlas.setEnabled(false);atlas.dispose();} }
          finally { if(atlasActive)heroArtStats.atlasActive--; heroArtStats.atlasStatus='off'; bridge?.dispose(); if(rootFit){rootMod?.setNeckRootFit(face,false);heroArtStats.neckRootActive--;} }
        }
        finally {
          if(wasActive)heroArtStats.neckActive--;
          try {mod.disposeAuthoredHeroHead(face);}
          finally { mounted.face.visible = true; heroArtStats.authoredActive--; if (hairFit) heroArtStats.regionalHairActive--; if(optics)heroArtStats.eyeOpticsActive--; }
        }
      },
    };
    heroArtStats.authoredHeads++;
    heroArtStats.authoredActive++;
    if(optics)heroArtStats.eyeOpticsActive++;
    if (hairFit) {
      heroArtStats.regionalHairMounts++; heroArtStats.regionalHairActive++;
      heroArtStats.regionalCapTriangles = hairFit.capTriangles; heroArtStats.regionalGroomTriangles = hairFit.groomTriangles;
    }
  }).catch((error: unknown) => {
    if (art.active) heroArtStats.authoredError = String(error);
  });
}

/** The continuous cloth pilot already exists in the art lab. Review it on the
 * same playable rig, without changing the pose controller or equipping items.
 * Do not present it as a fitted asset for unsupported creator variations. */
function requestTailoredOutfit(art: Art, root: THREE.Object3D, anchors: HeroBodyAnchors, look: HeroLook): void {
  if (typeof location === 'undefined') return;
  const upper=new URLSearchParams(location.search).get('herooutfit')==='upper';
  if(upper){requestUpperGarment(art,root,anchors,look);return;}
  if (!wantsTailoredLiveOutfit(location.search, look, artLite())) return;
  const body = root.getObjectByName('hero-body');
  const segmented = art.body;
  if (!body || !segmented) return;
  void import('../render/gfx/hero-connected-outfit.ts').then((mod) => {
    if (!art.active || artLite()) return;
    clearActorCameraFade(art.root);
    const stage = new THREE.Group();
    stage.name = 'art-live-tailored-review';
    body.add(stage);
    let outfit: ReturnType<typeof mod.mountConnectedOutfit> | undefined;
    try {
      outfit = mod.mountConnectedOutfit(stage, anchors, look.topColor, look.bottomColor);
      outfit.setTailoring(true);
      outfit.sync();
      const mounted = outfit;
      stage.traverse((m) => { m.userData.noRigBatch = true; });
      segmented.setOutfitVisible(false);
      art.tailored = {
        sync: () => mounted.sync(),
        dispose: () => {
          try { mounted.dispose(); }
          finally { stage.removeFromParent(); segmented.setOutfitVisible(true); heroArtStats.tailoredActive--; }
        },
      };
      heroArtStats.tailoredMounts++;
      heroArtStats.tailoredActive++;
    } catch (error) {
      try { outfit?.dispose(); }
      finally { stage.removeFromParent(); segmented.setOutfitVisible(true); }
      throw error;
    }
  }).catch((error: unknown) => {
    if (art.active) heroArtStats.tailoredError = String(error);
  });
}

/** ART-12 upper-only pilot, distinct from the full connected outfit.
 * Keep the original lower body, belt, neck, hands and sockets. */
function requestUpperGarment(art:Art,root:THREE.Object3D,anchors:HeroBodyAnchors,look:HeroLook){
  if(artLite()||look.gender!=='male'||look.build!==.5||look.height!==.5||look.top!=='long'||look.bottom!=='jeans'||look.shoes!=='boots')return;
  const body=root.getObjectByName('hero-body'),segmented=art.body;
  if(!body||!segmented)return;
  const lowerRequested=new URLSearchParams(location.search).get('herolower')==='tailored';
  void Promise.all([import('../render/gfx/hero-upper-garment-binding.ts'),lowerRequested
    ? import('./hero-live-lower.ts').catch(error=>{if(art.active)heroArtStats.lowerError=String(error);return null;})
    : Promise.resolve(null)]).then(([mod,lowerMod])=>{
    if(!art.active||artLite())return;
    clearActorCameraFade(art.root);
    const stage=new THREE.Group();stage.name='art-live-upper-review';body.add(stage);
    let outfit:ReturnType<typeof mod.mountHeroUpperGarment>|undefined;
    try{
      const motionRequested=new URLSearchParams(location.search).get('herouppermotion')==='1';
      outfit=mod.mountHeroUpperGarment(stage,anchors,look.topColor,look.build,motionRequested);
      outfit.setFinish(true);outfit.setCuffs(true);outfit.setVisible(true);
      const m=outfit.metrics();
      if(!m.visible||m.bones!==5||!m.cuffTriangles||!m.patternVertices||!m.collarVertices)throw Error('upper garment incomplete');
      stage.traverse(o=>{o.userData.noRigBatch=true;});
      segmented.setUpperVisible(false);
      const mounted=outfit;
      let lower:ReturnType<NonNullable<typeof lowerMod>['mountLiveLower']>|undefined;
      if(lowerMod){
        try{
          const flags=new URLSearchParams(location.search);
          lower=lowerMod.mountLiveLower(stage,anchors,segmented,look,{dqs:flags.get('herodeform')==='dqs',waist:flags.get('herowaist')==='fitted'});
          const m=lower.metrics;
          heroArtStats.lowerActive++;heroArtStats.lowerMounts++;
          heroArtStats.lowerVertices=m.vertices;heroArtStats.lowerTriangles=m.triangles;heroArtStats.lowerBones=m.bones;
          heroArtStats.lowerWaist=m.waist;heroArtStats.lowerAnkleFit=m.ankleFit;heroArtStats.lowerBootMeshes=m.bootMeshes;heroArtStats.lowerBootTriangles=m.bootTriangles;heroArtStats.lowerBeltTriangles=m.beltTriangles;
        }catch(error){heroArtStats.lowerError=String(error);}
      }
      const syncLowerMetrics=()=>{if(!lower)return;heroArtStats.lowerFootwear=lower.footwear();const d=lower.deformation();heroArtStats.lowerDqs=d.correction;heroArtStats.lowerDqsRigid=d.rigid;heroArtStats.lowerDqsUpdates=d.updates;heroArtStats.lowerDqsMs=d.cpuMs;};
      syncLowerMetrics();
      const releaseLower=()=>{if(lower){const old=lower;lower=undefined;clearActorCameraFade(art.root);try{old.dispose();}finally{heroArtStats.lowerActive--;heroArtStats.lowerFootwear=[];heroArtStats.lowerDqs=false;heroArtStats.lowerDqsRigid=false;heroArtStats.lowerDqsUpdates=0;heroArtStats.lowerDqsMs=0;heroArtStats.lowerBeltTriangles=0;}}};
      art.tailored={sync:(dt=0,anim='idle',speed=0,accel=0,contact=false)=>{mounted.sync();mounted.updateMotion(dt,anim,speed,accel,contact);const m=mounted.motionMetrics();heroArtStats.upperMotionFrames=m.frames;heroArtStats.upperMotionWeights=m.weights;if(lower){try{lower.sync();syncLowerMetrics();}catch(error){heroArtStats.lowerError=String(error);releaseLower();}}},dispose:()=>{
        try{releaseLower();}
        finally{try{mounted.dispose();}
          finally{stage.removeFromParent();segmented.setUpperVisible(true);heroArtStats.upperActive--;if(motionRequested)heroArtStats.upperMotionActive--;heroArtStats.upperMotionWeights=[0,0,0,0];}}
      }};
      heroArtStats.upperActive++;heroArtStats.upperMounts++;
      if(motionRequested){const m=mounted.motionMetrics();heroArtStats.upperMotionActive++;heroArtStats.upperMotionChanged=m.changed;heroArtStats.upperMotionDelta=m.maxDelta;}
      heroArtStats.upperVertices=m.vertices;heroArtStats.upperTriangles=m.triangles;heroArtStats.upperBones=m.bones;
      heroArtStats.upperCuffTriangles=m.cuffTriangles;heroArtStats.upperPatternVertices=m.patternVertices;heroArtStats.upperCollarVertices=m.collarVertices;
    }catch(error){
      try{outfit?.dispose();}finally{stage.removeFromParent();segmented.setUpperVisible(true);}
      throw error;
    }
  }).catch(error=>{if(art.active)heroArtStats.upperError=String(error);});
}

/** Mount on a freshly built adult hero rig; returns the rig. Never throws: a rig the anchors do not fit stays as it was. */
export function attachHeroArt(rig: CharacterRig, look: HeroLook): CharacterRig {
  if (!on()) { heroArtStats.skipped = 'flag'; return rig; }
  const art: Art = { active: true, root: rig.root, px: rig.root.position.x, pz: rig.root.position.z, speed: 0, yaw: rig.root.rotation.y, look, lite: artLite() };
  const shownBefore: THREE.Object3D[] = []; rig.root.traverseVisible((m) => { if ((m as THREE.Mesh).isMesh) shownBefore.push(m); }); // ==== LIVEOPS ==== HERO-BATCH: the legacy meshes the art hides below
  if (typeof location !== 'undefined' && wantsLiveAction(location.search)) {
    art.action = { right: rig.root.getObjectByName('hero-held-tool'), left: rig.root.getObjectByName('offhand') };
  }
  const bag = rig.root.getObjectByName('gear-bag'); // the worn backpack lags behind on starts, stops and turns (secondary-motion)
  if (bag) art.sec = new SecondaryArtMotion({ bag });
  try {
    const mounted = mountHead(rig.root, look);
    art.head = mounted.dispose;
    heroArtStats.heads++;
    requestAuthoredHead(art, mounted, look);
  } catch (e) { heroArtStats.skipped = 'head ' + (e as Error).message; }
  if (heroArtSupports(look)) {
    try {
      const root = rig.root;
      const torso = root.getObjectByName('gear-vest')?.parent;
      if (!torso) throw new Error('torso');
      const limb = (name: string, leg: boolean) => {
        const socket = root.getObjectByName(name);
        const lower = leg ? socket?.parent?.parent : socket?.parent;
        const upper = lower?.parent;
        if (!upper || !lower) throw new Error('limb ' + name);
        return { upper, lower, oldUpper: meshes(upper), oldLower: meshes(lower) };
      };
      const feet = look.shoes !== 'boots' ? undefined : ['gear-boot-l', 'gear-boot-r'].map((n) => {
        const pivot = root.getObjectByName(n)?.parent;
        if (!pivot) throw new Error('foot ' + n);
        return { pivot, old: meshes(pivot) };
      });
      const anchors: HeroBodyAnchors = {
        torso, oldTorso: meshes(torso),
        arms: [limb('gear-glove-l', false), limb('gear-glove-r', false)],
        legs: [limb('gear-boot-l', true), limb('gear-boot-r', true)],
        ...(feet ? { feet } : {}), shoeColor: look.shoeColor,
      };
      const o: HumanSculpt = { skin: SKIN_TONES[look.skin] ?? SKIN_TONES[1]!, hair: look.hairColor, top: look.topColor, bottom: look.bottomColor, build: look.build, female: look.gender === 'female', age: 'young' };
      o.sleeve = look.top === 'tee' ? 'short' : look.top === 'vest' ? 'none' : 'long';
      o.trousers = look.bottom === 'shorts' ? 'short' : 'long';
      art.body = mountHeroFullBody(anchors, o, artDetail());
      heroArtStats.mounted++;
      if (typeof location !== 'undefined' && wantsHeroSurface(location.search, artLite())) {
        try {
          art.surface = installLiveSkinMaterials(root, look);
          if (art.surface.meshes) heroArtStats.surfaceMounts++;
          heroArtStats.surfaceMeshes += art.surface.meshes;
          heroArtStats.surfaceSkinTriangles += art.surface.skinTriangles;
        } catch (error) { heroArtStats.surfaceError = String(error); }
      }
      requestTailoredOutfit(art, root, anchors, look);
    } catch (e) {
      heroArtStats.skipped = 'body ' + (e as Error).message;
    }
  } else heroArtStats.skipped = heroArtStats.skipped || 'look';
  for (const m of shownBefore) { let c: THREE.Object3D | null = m; while (c && c !== rig.root && c.visible) c = c.parent; if (c !== rig.root) m.userData.noRigBatch = true; } // ==== LIVEOPS ==== HERO-BATCH: hidden by the art = out of the rig batch (W10 baked 11.6k hidden legacy tris into 3 draws + their shadow)
  if (art.head || art.body || art.sec) (rig.root.userData as { heroArt?: Art }).heroArt = art;
  return rig;
}

/** Once per frame after rig.update: copies the joint rotations to the weighted limbs, moves hands and cloth, swings the bag. */
export function syncHeroArt(rig: CharacterRig, dt: number): void {
  const a = (rig.root.userData as { heroArt?: Art }).heroArt;
  if (!a || !Number.isFinite(dt) || !(dt > 0)) return;
  if (a.look && a.lite !== artLite()) { releaseHeroArt(rig); attachHeroArt(rig, a.look); return; } // the tier changed: rebuild at the other detail
  const t0 = performance.now();
  const p = rig.root.position;
  let speed = Math.min(9, Math.hypot(p.x - a.px, p.z - a.pz) / dt);
  let accel = (speed - a.speed) / dt;
  let dyaw = rig.root.rotation.y - a.yaw;
  dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
  const d = Math.min(0.1, dt);
  let turn = dyaw / d;
  if (a.action) {
    const motion = sampleHeroMotion(a,p.x,p.z,rig.root.rotation.y,dt);
    if (!motion.valid) { a.px = NaN; a.sec?.reset(); return; }
    speed=motion.speed;accel=motion.accel;turn=motion.turn;
    if (motion.rebase) {
      heroArtStats.motionRebases++;
      heroArtStats.motionLastRebase={speed,accel,turn,distance:Math.hypot(p.x-a.px,p.z-a.pz),dt};
      a.sec?.reset();
    }
  }
  a.px = p.x; a.pz = p.z; a.speed = speed; a.yaw = rig.root.rotation.y;
  const action = a.action ? heroLiveAction(rig.poser?.anim ?? 'idle', rig.poser?.speed ?? speed,
    hasVisibleHeldMesh(a.action.right), hasVisibleHeldMesh(a.action.left)) : undefined;
  a.body?.update(d, speed, accel, turn, rig.poser?.phase ?? 0, action?.grip ?? 0);
  a.authored?.update(d, action?.speed ?? speed, action?.mode ?? 'quiet');
  if (action) {
    heroArtStats.actionMode = action.mode;
    heroArtStats.gripLeft = action.grip.left;
    heroArtStats.gripRight = action.grip.right;
    heroArtStats.actionFrames++;
  }
  if (a.tailored) {
    try { a.tailored.sync(dt,rig.poser?.anim??'idle',rig.poser?.speed??speed,Math.max(-8,Math.min(8,accel)),!!action&&(action.grip.left>0||action.grip.right>0)); }
    catch (error) {
      const failed = a.tailored;
      a.tailored = undefined;
      heroArtStats.tailoredError = String(error);
      clearActorCameraFade(a.root);
      failed.dispose(); // revert to the segmented body on a failed optional sync
    }
  }
  if (a.sec) {
    a.sec.update(speed, Math.max(-8, Math.min(8, accel)), Math.max(-4, Math.min(4, turn)), 0, d);
    const bag = a.bag ?? (a.bag = rig.root.getObjectByName('gear-bag') ?? undefined);
    if (bag) heroArtStats.bagSwing = Math.max(heroArtStats.bagSwing, Math.abs(bag.rotation.x), Math.abs(bag.rotation.z));
  }
  heroArtStats.ms += (performance.now() - t0 - heroArtStats.ms) * 0.05; // EMA of the cost per frame
}

/** Before the rig is disposed (the mount's cleanup has to run first). */
export function releaseHeroArt(rig: CharacterRig): void {
  const ud = rig.root.userData as { heroArt?: Art };
  if (!ud.heroArt) return;
  const art = ud.heroArt;
  clearActorCameraFade(rig.root);
  art.active = false; // cancel a still-pending authored module before disposing the mount
  ud.heroArt = undefined;
  try { art.sec?.reset(); }
  finally {
    try { art.tailored?.dispose(); }
    finally {
      try { art.authored?.dispose(); }
      finally {
        try {
          if (art.surface) {
            heroArtStats.surfaceMeshes -= art.surface.meshes;
            heroArtStats.surfaceSkinTriangles -= art.surface.skinTriangles;
            art.surface.dispose();
          }
        } finally { try { art.body?.dispose(); } finally { art.head?.(); } }
      }
    }
  }
}
