import * as THREE from 'three';
import type { Game } from '@shared/index.ts';
import world from '../../../../data/world-map.json';
import type { SkyRig } from '../sky';
import type { Q } from '../quality';
import {applyWind} from '../wind';
import {setGrassArt} from './grass-shape';
import {art,nextGraphics,cellRandom,pointSegmentDistance,shadowSettings,fogTarget,PostGuard} from './model';
import {GROUND_COVER_MAX_INSTANCES,groundCoverCap,groundCoverSamples,groundCoverCells,groundCoverCacheKey} from './ground-cover-layout.mjs';
import {groundCoverRegion,groundCoverStyle} from './ground-cover-style.mjs';
import {nearCoverFadeBounds,injectNearCoverFade} from './ground-cover-fade-model.mjs';

const terrainHooked=new WeakSet<THREE.Material>();
const waterHooked=new WeakSet<THREE.Material>();
const LAND_MARK='vec3 col = grassC * b4.x + dirtC * b4.y + rockC * b4.z + sandC * b4.w;';
/** Preserve original shader hooks and uniforms; no monkey-patch to shared geometry. */
export function installTerrainArt(terrain:THREE.Mesh):void {
 const m=terrain.material;
 if(Array.isArray(m)||!(m instanceof THREE.MeshStandardMaterial)||terrainHooked.has(m))return;
 terrainHooked.add(m);
 const prev=m.onBeforeCompile,key=m.customProgramCacheKey();
 m.onBeforeCompile=function(shader,renderer){
   prev.call(this,shader,renderer);
   if(!shader.fragmentShader.includes(LAND_MARK)){console.warn('gfx terrain hook: baseline changed');return;}
   shader.uniforms.uTfArt=nextGraphics;
   shader.fragmentShader='uniform float uTfArt;\n'+shader.fragmentShader.replace(LAND_MARK,LAND_MARK+`
     if(uTfArt > 0.5){
       float dryK=smoothstep(.34,.72,nLow*.65+nMid*.35+clamp((vTfPos.y-9.0)*.025,-.15,.2));
       vec3 dryC=tfAntiTile(map,wp+vec2(13.7,7.1),3.2,far)*vec3(1.02,.90,.65);
       col=grassC*vec3(.84,.86,.87)*b4.x*(1.0-dryK)+dryC*b4.x*dryK+dirtC*b4.y+rockC*vec3(.92,.94,.95)*b4.z+sandC*b4.w;
     }
   `).replace('roughnessFactor = mix(roughnessFactor, 0.3, tfWetK);','roughnessFactor = mix(roughnessFactor, mix(0.3,0.42,uTfArt), tfWetK);');
 };
 m.customProgramCacheKey=()=>key+'|tf-art-v2';m.needsUpdate=true;
}
export function installWaterArt(water:THREE.Group):void {
 const mesh=water.getObjectByName('water-surface') as THREE.Mesh|undefined;
 const m=mesh?.material;
 if(!(m instanceof THREE.ShaderMaterial)||waterHooked.has(m))return;
 const f=m.fragmentShader;
 if(!f.includes('vec3 body = mix(uShallow, uDeep, dT);')||!f.includes('fres = clamp(fres + 0.06, 0.0, 1.0);')){console.warn('gfx water hook: baseline changed');return;}
 waterHooked.add(m);m.uniforms.uTfArt=nextGraphics;
 m.fragmentShader='uniform float uTfArt;\n'+f
 .replace('fres = clamp(fres + 0.06, 0.0, 1.0);','fres = mix(clamp(fres + 0.06, 0.0, 1.0),0.0204+0.9796*pow(1.0-max(dot(n,v),0.0),5.0),uTfArt);')
 .replace('vec3 body = mix(uShallow, uDeep, dT);','vec3 body = mix(uShallow, uDeep, dT); if(uTfArt>0.5){vec3 tr=exp(-vec3(.22,.10,.055)*depth);body=uShallow*tr+uDeep*(vec3(1.0)-tr);}')
 .replace('calm * 1.4;','calm * mix(1.4,.65,uTfArt);')
 .replace('float band = 0.28 + 0.2 * lap;','float band = mix(0.28+0.2*lap,0.16+0.16*lap,uTfArt);');
 m.needsUpdate=true;
}
const v0=new THREE.Vector3(),v1=new THREE.Vector3(),v2=new THREE.Vector3(),delta=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
function snap(sun:THREE.DirectionalLight){
 const step=(sun.shadow.camera.right-sun.shadow.camera.left)/sun.shadow.mapSize.x;
 v0.copy(sun.position).sub(sun.target.position).normalize();v1.crossVectors(up,v0).normalize();if(v1.lengthSq()<.5)return;
 v2.crossVectors(v0,v1).normalize();const p=sun.target.position,x=p.dot(v1),z=p.dot(v2);
 delta.copy(v1).multiplyScalar(Math.round(x/step)*step-x).addScaledVector(v2,Math.round(z/step)*step-z);
 sun.position.add(delta);p.add(delta);
}
/** Keep near-cover radial fade separate from the shared (farther) grass wind fade. */
function installNearCoverFade(m:THREE.MeshStandardMaterial,range:{value:THREE.Vector2}):void{
 const original=m.onBeforeCompile,key=m.customProgramCacheKey();
 m.onBeforeCompile=function(shader,renderer){
  original.call(this,shader,renderer);
  const fragment=injectNearCoverFade(shader.fragmentShader);
  if(fragment===shader.fragmentShader)return;
  shader.uniforms.uTfCoverEdge=range;
  shader.fragmentShader=fragment;
 };
 m.customProgramCacheKey=()=>key+'|tf-near-cover-edge-v1';m.needsUpdate=true;
}
const roadNodes=new Map(world.trailGraph.nodes.map(n=>[n.id,n]));
const roads=world.trailGraph.edges.map(e=>{const a=roadNodes.get(e.a)!,b=roadNodes.get(e.b)!;return [a.x,a.z,b.x,b.z] as const;});
/** Cosmetic, deterministic clumps. Exact world-v2 road masks; conservative build and settlement clearance. */
class GroundCover {
 readonly mesh:THREE.InstancedMesh;private key='';private readonly dummy=new THREE.Object3D();private readonly tint=new THREE.Color();private readonly edge={value:new THREE.Vector2(15,27)};
 constructor(){
  const g=new THREE.BufferGeometry(),pos:number[]=[],uv:number[]=[];
  for(let i=0;i<3;i++){const a=i*Math.PI/3,x=Math.cos(a)*.035,z=Math.sin(a)*.035;
   pos.push(-x,0,-z,x,0,z,x*.42+.035,.24,z*.42+.025,-x,0,-z,x*.42+.035,.24,z*.42+.025,-x*.42+.035,.24,-z*.42+.025,-x*.42+.035,.24,-z*.42+.025,x*.42+.035,.24,z*.42+.025,.10,.40,.075);uv.push(0,0,1,0,.7,.6,0,0,.7,.6,.3,.6,.3,.6,.7,.6,.5,1);}
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();
  // Instance colours supply subtle regional variety using one existing PBR material.
  const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.94,side:THREE.DoubleSide});applyWind(m,{height:.56,amp:.3,grass:true});installNearCoverFade(m,this.edge);
  this.mesh=new THREE.InstancedMesh(g,m,GROUND_COVER_MAX_INSTANCES);this.mesh.name='gfx-near-ground';this.mesh.count=0;this.mesh.frustumCulled=false;this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
 }
 update(game:Game,p:THREE.Vector3,q:Q,enabled:boolean){
  this.mesh.visible=enabled&&q!=='low';if(!this.mesh.visible){this.key='';return;}
  const cx=Math.floor(p.x/12),cz=Math.floor(p.z/12),st=game.state;
  const tier=art.tiers[q]??art.tiers.high;
  const radius=tier.grassNear,span=Math.ceil((radius+9)/2),mx=cx*12+6,mz=cz*12+6;
  const [fadeStart,fadeEnd]=nearCoverFadeBounds(radius);this.edge.value.set(fadeStart,fadeEnd);
  const nearbyBuilds=st.builds.filter(b=>Math.hypot(b.x-mx,b.z-mz)<radius+15);
  const key=groundCoverCacheKey(st.seed,st.mapId,st.worldV,q,cx,cz,st.terrainDelta?.rev,nearbyBuilds);if(this.key===key)return;this.key=key;
  const nearRoads=st.worldV===2?roads.filter(r=>pointSegmentDistance(mx,mz,...r)<radius+12):[];
  const cap=groundCoverCap(q),d=this.dummy;let n=0;
  // Centre-out rings avoid row-major bias; sparse outer clumps preserve all compass directions.
  for(const [i,j] of groundCoverCells(span)){
   if(n>=cap)break;
   const ix=Math.floor(mx/2)+i,iz=Math.floor(mz/2)+j;
   const region=groundCoverRegion(world.regions,st.mapId,ix*2+1,iz*2+1);
   const cellDistance=Math.hypot((ix+.5)*2-mx,(iz+.5)*2-mz);
   const perCell=groundCoverSamples(q,cellDistance,radius);
   for(let k=0;k<perCell&&n<cap;k++){
    const x=(ix+cellRandom(ix,iz,k*7,st.seed))*2,z=(iz+cellRandom(ix,iz,k*7+1,st.seed))*2;
    if(Math.hypot(x-mx,z-mz)>radius||Math.hypot(x-st.camp.x,z-st.camp.z)<12||Math.hypot(x-st.lake.x,z-st.lake.z)<96||nearRoads.some(r=>pointSegmentDistance(x,z,...r)<3)||nearbyBuilds.some(b=>Math.hypot(x-b.x,z-b.z)<2.7)||st.villages.some(v=>Math.hypot(x-v.center.x,z-v.center.z)<14))continue;
    const y=game.heightAt(x,z);
    // Keep the legacy water/slope masks; avoid global water assumptions on world-v2.
    const slope=Math.hypot(game.heightAt(x+.5,z)-game.heightAt(x-.5,z),game.heightAt(x,z+.5)-game.heightAt(x,z-.5));
    if((st.worldV!==2&&y<game.waterLevel+.35)||slope>.6)continue;
    const scale=.65+.6*cellRandom(ix,iz,k*7+2,st.seed),look=groundCoverStyle(region,ix,iz,k,st.seed,slope);
    d.position.set(x,y,z);
    d.rotation.set(look.tiltX,cellRandom(ix,iz,k*7+3,st.seed)*Math.PI*2,look.tiltZ);
    d.scale.set(scale*look.width,scale*look.height,scale*look.width);
    d.updateMatrix();this.mesh.setMatrixAt(n,d.matrix);this.mesh.setColorAt(n++,this.tint.setHex(look.color));
   }
  }
  this.mesh.count=n;this.mesh.instanceMatrix.needsUpdate=true;
  if(this.mesh.instanceColor)this.mesh.instanceColor.needsUpdate=true;
 }
 dispose(){this.mesh.geometry.dispose();(this.mesh.material as THREE.Material).dispose();}
}
export interface GraphicsContext { scene:THREE.Scene;sky:SkyRig;renderer:THREE.WebGLRenderer;game:Game;software:boolean;enabled:boolean }
export class GraphicsArt {
 private readonly cover?:GroundCover;private readonly ambient?:THREE.AmbientLight;private readonly fill?:THREE.DirectionalLight;private lastTier='';readonly post=new PostGuard();
 constructor(privateCtx:GraphicsContext){this.ctx=privateCtx;nextGraphics.value=privateCtx.enabled?1:0;
  if(!privateCtx.enabled)return;
  this.ambient=privateCtx.scene.children.find(x=>x instanceof THREE.AmbientLight) as THREE.AmbientLight|undefined;
  this.fill=privateCtx.scene.children.find(x=>x instanceof THREE.DirectionalLight&&x!==privateCtx.sky.sun) as THREE.DirectionalLight|undefined;
  if(!privateCtx.software){this.cover=new GroundCover();privateCtx.scene.add(this.cover.mesh);}
 }
 private readonly ctx:GraphicsContext;
 /** Call after legacy sky/weather/exposure/fog updates and before rendering. Does not own game state. */
 frame(terrain:THREE.Mesh,water:THREE.Group,p:THREE.Vector3,q:Q,soft:boolean,grass?:THREE.InstancedMesh){
  const c=this.ctx;if(!c.enabled)return;if(grass)setGrassArt(grass,true);installTerrainArt(terrain);installWaterArt(water);
  const day=Math.max(0,Math.sin((c.game.state.timeOfDay-.25)*Math.PI*2)),night=1-Math.min(1,day/.1),t=art.common;
  // Retain original weather/flash/palette; adjust existing intensities, not replace weather.
  c.sky.sun.intensity*=day>.1?t.daySun/2.55:t.nightSun/.7;
  c.sky.hemi.intensity*=.72;
  if(this.ambient)this.ambient.intensity=(1-night)*t.dayAmbient+night*.19;
  if(this.fill)this.fill.intensity=(1-night)*t.dayFill+night*.18;
  c.renderer.toneMappingExposure=t.dayExposure*(1+(t.nightExposureMultiplier-1)*night);
  if(c.scene.fog instanceof THREE.FogExp2)c.scene.fog.density=fogTarget(c.game.state.weather,day>.05&&day<.35?1:0);
  const tier=q+':'+soft;
  if(this.lastTier!==tier){this.lastTier=tier;const v=shadowSettings(q,soft),s=c.sky.sun.shadow,cam=s.camera;
   if(s.mapSize.x!==v.size){s.map?.dispose();s.map=null;s.mapSize.set(v.size,v.size);}
   cam.left=cam.bottom=-v.span/2;cam.right=cam.top=v.span/2;cam.updateProjectionMatrix();s.bias=v.bias;s.normalBias=v.normalBias;
  }
  if(c.renderer.shadowMap.enabled)snap(c.sky.sun);
  this.cover?.update(c.game,p,q,!soft);
 }
 dispose(){if(this.cover){this.ctx.scene.remove(this.cover.mesh);this.cover.dispose();}nextGraphics.value=0;}
}
