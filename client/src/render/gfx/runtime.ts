import * as THREE from 'three';
import type { Game } from '@shared/index.ts';
import world from '../../../../data/world-map.json';
import type { SkyRig } from '../sky';
import type { Q } from '../quality';
import {applyWind} from '../wind';
import {fx} from '../fx';
import {setGrassArt} from './grass-shape';
import {art,nextGraphics,cellRandom,pointSegmentDistance,shadowSettings,fogTarget,PostGuard} from './model';

const terrainHooked=new WeakSet<THREE.Material>();
const waterHooked=new WeakSet<THREE.Material>();
const coverDew={value:0};
const coverSun={value:new THREE.Vector3(0,1,0)};
const coverRain={value:0};
const surfaceMoisture={value:new THREE.Vector4()};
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
   shader.uniforms.uTfCloudTime=fx.time;
   shader.uniforms.uTfCloudDay=fx.day;
   shader.uniforms.uTfCloudRain=fx.rain;
   shader.uniforms.uTfSurfaceWet=fx.wet;
   shader.uniforms.uTfMaterialWet=surfaceMoisture;
   shader.fragmentShader='uniform float uTfArt;\nuniform float uTfCloudTime;\nuniform float uTfCloudDay;\nuniform float uTfCloudRain;\nuniform float uTfSurfaceWet;\nuniform vec4 uTfMaterialWet;\n'+shader.fragmentShader.replace(LAND_MARK,LAND_MARK+`
     if(uTfArt > 0.5){
       float dryK=smoothstep(.34,.72,nLow*.65+nMid*.35+clamp((vTfPos.y-9.0)*.025,-.15,.2));
       vec3 dryC=tfAntiTile(map,wp+vec2(13.7,7.1),3.2,far)*vec3(1.02,.90,.65);
       col=grassC*vec3(.84,.86,.87)*b4.x*(1.0-dryK)+dryC*b4.x*dryK+dirtC*b4.y+rockC*vec3(.92,.94,.95)*b4.z+sandC*b4.w;
       // Broad moving cloud shade, a procedural approximation with no shadow pass.
       vec2 cloudP=wp*.018+vec2(uTfCloudTime*.008,uTfCloudTime*.004);
       float cloudField=sin(cloudP.x+sin(cloudP.y*.7))*.55+sin(cloudP.y*1.4+cloudP.x*.3)*.45;
       float cloudShade=smoothstep(.15,.8,cloudField)*uTfCloudDay*(1.0-.65*uTfCloudRain);
       col*=1.0-.18*cloudShade;
       // Small-scale color relief is stronger near the camera and vanishes at distance.
       float grain=sin(wp.x*18.3+sin(wp.y*11.7))*sin(wp.y*17.1);
       float detail=(1.0-smoothstep(12.0,48.0,length(vTfPos-cameraPosition)));
       col*=1.0+grain*detail*(.025*b4.x+.065*b4.y+.045*b4.z+.035*b4.w);
       // Stable moss islands in sheltered-looking terrain depressions; artistic, not ecological simulation.
       float mossPatch=smoothstep(.46,.78,nLow*.65+nMid*.35);
       float moss=mossPatch*b4.z*(.20+.55*uTfSurfaceWet);
       col=mix(col,col*vec3(.73,1.09,.59),moss);
       // Damp exposed soil retains dark micro-patches even when rain has ended.
       float damp=smoothstep(.25,.72,uTfMaterialWet.y+nMid*.16-.08)*b4.y;
       col*=mix(1.0,.86,damp);
     }
   `).replace('mapN.xy *= normalScale;',`mapN.xy *= normalScale;
        // Tangent-space microrelief complements the existing authored splat normals.
        if(uTfArt>.5 && uDetail>1.5){
          float fadeMicro=1.0-smoothstep(9.0,32.0,length(vTfPos-cameraPosition));
          vec2 microP=vTfPos.xz*vec2(13.7,17.3);
          vec2 microN=vec2(sin(microP.x+sin(microP.y*.57)),cos(microP.y+sin(microP.x*.61)));
          float microStrength=dot(vec4(tfNwG,tfNwD,tfNwR,tfNwS),vec4(.025,.075,.11,.045));
          mapN.xy+=microN*microStrength*fadeMicro*(1.0-.55*uTfSurfaceWet);
        }`)
        .replace('roughnessFactor = mix(roughnessFactor, 0.42, tfWetK);',`roughnessFactor = mix(roughnessFactor, 0.42, tfWetK);
        if(uTfArt>.5){
          float localWet=clamp(dot(vec4(tfNwG,tfNwD,tfNwR,tfNwS),uTfMaterialWet),0.0,1.0);
          roughnessFactor=mix(roughnessFactor,.36,localWet*.38);
        }`);
 };
 m.customProgramCacheKey=()=>key+'|tf-art-v7-material-drying';m.needsUpdate=true;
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
 .replace('body *= 0.22 + 0.78 * uDay;',`if(uTfArt>0.5 && uQ>1.5){
      // Approximate moving shallow-water caustics, not projected light geometry.
      vec2 cp=vW.xz*2.1;
      float a=abs(sin(cp.x+sin(cp.y*.7+t*.45)+t*.22));
      float b=abs(sin(cp.y-cp.x*.32+sin(cp.x*.8-t*.38)));
      float caustic=pow(1.0-min(a,b),6.0);
      float visibility=smoothstep(.03,.20,depth)*(1.0-smoothstep(.5,2.8,depth))*(1.0-smoothstep(25.0,80.0,dist))*uDay*(1.0-uRain);
      body+=vec3(.16,.20,.13)*caustic*visibility;
      // Submerged sediment variation follows the world rather than the screen.
      float sediment=wNoise(vW.xz*.65)*.65+wNoise(vW.xz*2.3)*.35;
      float bottomVisible=(1.0-smoothstep(.3,2.6,depth))*(1.0-smoothstep(35.0,95.0,dist));
      body=mix(body,body*mix(vec3(.82,.91,.85),vec3(1.04,1.02,.92),sediment),bottomVisible*.65);
    }
    body *= 0.22 + 0.78 * uDay;`)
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
const roadNodes=new Map(world.trailGraph.nodes.map(n=>[n.id,n]));
const roads=world.trailGraph.edges.map(e=>{const a=roadNodes.get(e.a)!,b=roadNodes.get(e.b)!;return [a.x,a.z,b.x,b.z] as const;});
/** Cosmetic, deterministic clumps. Exact world-v2 road masks; conservative build and settlement clearance. */
class GroundCover {
 readonly mesh:THREE.InstancedMesh;readonly litter:THREE.InstancedMesh;private readonly groundNormal=new THREE.Vector3();private key='';private readonly dummy=new THREE.Object3D();private readonly tint=new THREE.Color();
 readonly stats={rebuilds:0,candidates:0,heightProbes:0,instances:0,litterInstances:0,rebuildMs:0};
 constructor(){
  const g=new THREE.BufferGeometry(),pos:number[]=[],uv:number[]=[];
  for(let i=0;i<3;i++){const a=i*Math.PI/3,x=Math.cos(a)*.035,z=Math.sin(a)*.035;
   pos.push(-x,0,-z,x,0,z,x*.42+.035,.24,z*.42+.025,-x,0,-z,x*.42+.035,.24,z*.42+.025,-x*.42+.035,.24,-z*.42+.025,-x*.42+.035,.24,-z*.42+.025,x*.42+.035,.24,z*.42+.025,.10,.40,.075);uv.push(0,0,1,0,.7,.6,0,0,.7,.6,.3,.6,.3,.6,.7,.6,.5,1);}
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();
  const m=new THREE.MeshStandardMaterial({color:0x74834f,roughness:.94,side:THREE.DoubleSide});applyWind(m,{height:.56,amp:.3,grass:true});
  const previous=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.onBeforeCompile=function(shader,renderer){
   previous.call(this,shader,renderer);
   shader.uniforms.tfCoverWet=fx.wet;shader.uniforms.tfCoverDay=fx.day;shader.uniforms.tfCoverDew=coverDew;shader.uniforms.tfCoverSun=coverSun;shader.uniforms.tfCoverRain=coverRain;
   shader.vertexShader='varying float tfCoverHeight;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntfCoverHeight=position.y;');
   shader.fragmentShader='varying float tfCoverHeight;\nuniform float tfCoverWet;\nuniform float tfCoverDay;\nuniform float tfCoverDew;\nuniform vec3 tfCoverSun;\nuniform float tfCoverRain;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
     float bladeTip=smoothstep(0.0,.38,tfCoverHeight);
     // Root occlusion gives clumps contact with the ground without another shadow pass.
     diffuseColor.rgb*=mix(.64,1.12,bladeTip);
     diffuseColor.rgb*=1.0-.13*tfCoverWet;
   `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
     float leafMoisture=max(tfCoverWet,tfCoverDew);
     roughnessFactor=mix(roughnessFactor,.42,leafMoisture*smoothstep(.08,.32,tfCoverHeight));
   `).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
     // Thin leaves transmit a bounded amount of sunlight when viewed against the sun.
     vec3 leafLight=normalize((viewMatrix*vec4(tfCoverSun,0.0)).xyz);
     float backlight=pow(max(0.0,-dot(normalize(vViewPosition),leafLight)),3.0);
     float thinLeaf=smoothstep(.10,.37,tfCoverHeight);
     totalEmissiveRadiance+=diffuseColor.rgb*vec3(.85,1.0,.48)*(.14*backlight*thinLeaf*tfCoverDay*(1.0-.45*tfCoverRain));
   `);
  };
  m.customProgramCacheKey=()=>key+'|cover-root-ao-dew-transmission-v4';
  this.mesh=new THREE.InstancedMesh(g,m,8000);this.mesh.name='gfx-near-ground';this.mesh.count=0;this.mesh.frustumCulled=false;this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  // One bounded batch of small curled leaves, sharing the cover rebuild.
  const leaf=new THREE.BufferGeometry();
  leaf.setAttribute('position',new THREE.Float32BufferAttribute([
   0,.006,-.14, -.055,.025,-.025, 0,.018,.015,
   0,.006,-.14, 0,.018,.015, .055,.025,-.025,
   -.055,.025,-.025, 0,.005,.13, 0,.018,.015,
   0,.018,.015, 0,.005,.13, .055,.025,-.025
  ],3));leaf.computeVertexNormals();
  this.litter=new THREE.InstancedMesh(leaf,new THREE.MeshStandardMaterial({color:0xffffff,roughness:.93,side:THREE.DoubleSide}),1000);
  this.litter.name='gfx-ground-leaf-litter';this.litter.receiveShadow=true;this.litter.count=0;this.litter.frustumCulled=false;this.litter.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
 }
 update(game:Game,p:THREE.Vector3,q:Q,enabled:boolean){
  this.mesh.visible=enabled&&q!=='low';this.litter.visible=this.mesh.visible&&(q==='high'||q==='ultra');if(!this.mesh.visible){this.key='';this.stats.instances=0;this.stats.litterInstances=0;return;}
  const cx=Math.floor(p.x/12),cz=Math.floor(p.z/12),st=game.state;
  const tier=art.tiers[q]??art.tiers.high;
  const radius=tier.grassNear,span=Math.ceil((radius+9)/2),mx=cx*12+6,mz=cz*12+6;
  const nearbyBuilds=st.builds.filter(b=>Math.hypot(b.x-mx,b.z-mz)<radius+15);
  const key=[st.seed,st.mapId,st.worldV,q,cx,cz,...nearbyBuilds.map(b=>b.uid+':'+b.x+':'+b.z)].join('|');if(this.key===key)return;this.key=key;
  const started=performance.now();let candidates=0,heightProbes=0;
  const nearRoads=st.worldV===2?roads.filter(r=>pointSegmentDistance(mx,mz,...r)<radius+12):[];
  const cap=Math.min(this.mesh.instanceMatrix.count,q==='ultra'?12000:q==='high'?8000:4800),d=this.dummy;let n=0,litterN=0;
  // Fill concentric rings first: the cap must not remove vegetation nearest the player.
  // Enumerate only each ring's perimeter: O(span²), not repeated square scans.
  for(let ring=0;ring<=span&&n<cap;ring++)for(let edgeIndex=0;edgeIndex<(ring===0?1:8*ring)&&n<cap;edgeIndex++){
   const side=ring===0?0:Math.floor(edgeIndex/(2*ring));
   const offset=ring===0?0:edgeIndex%(2*ring);
   const i=side===0?-ring+offset:side===1?ring:side===2?ring-offset:-ring;
   const j=side===0?-ring:side===1?-ring+offset:side===2?ring:ring-offset;
   const ix=Math.floor(mx/2)+i,iz=Math.floor(mz/2)+j;
   for(let k=0;k<(q==='ultra'?16:q==='high'?12:8)&&n<cap;k++){
    candidates++;
    const x=(ix+cellRandom(ix,iz,k*7,st.seed))*2,z=(iz+cellRandom(ix,iz,k*7+1,st.seed))*2;
    if(Math.hypot(x-mx,z-mz)>radius||Math.hypot(x-st.camp.x,z-st.camp.z)<12||Math.hypot(x-st.lake.x,z-st.lake.z)<96||nearRoads.some(r=>pointSegmentDistance(x,z,...r)<3)||nearbyBuilds.some(b=>Math.hypot(x-b.x,z-b.z)<2.7)||st.villages.some(v=>Math.hypot(x-v.center.x,z-v.center.z)<14))continue;
    // Interpolate across patch boundaries rather than painting square patches.
    const gx=x/8,gz=z/8,ax=Math.floor(gx),az=Math.floor(gz);
    const tx=THREE.MathUtils.smoothstep(gx-ax,0,1),tz=THREE.MathUtils.smoothstep(gz-az,0,1);
    const patch=THREE.MathUtils.lerp(
     THREE.MathUtils.lerp(cellRandom(ax,az,31,st.seed),cellRandom(ax+1,az,31,st.seed),tx),
     THREE.MathUtils.lerp(cellRandom(ax,az+1,31,st.seed),cellRandom(ax+1,az+1,31,st.seed),tx),tz);
    const edge=1-THREE.MathUtils.smoothstep(Math.hypot(x-mx,z-mz),radius*.75,radius);
    if(cellRandom(ix,iz,k*7+5,st.seed)>edge*(.55+.45*patch))continue;
    // Reject sparse cells before expensive terrain sampling; accepted positions are unchanged.
    heightProbes++;
    const y=game.heightAt(x,z);
    // Current v2 uses lake-only water. Do not assume a global water level in uplands or coast.
    if(st.worldV!==2&&y<game.waterLevel+.35)continue;
    heightProbes+=4;
    const sx=game.heightAt(x+.5,z)-game.heightAt(x-.5,z),sz=game.heightAt(x,z+.5)-game.heightAt(x,z-.5);
    if(Math.hypot(sx,sz)>.6)continue;
    const scale=.48+.55*cellRandom(ix,iz,k*7+2,st.seed)+.35*patch;
    this.tint.setRGB(.76+.22*patch,.83+.17*patch,.67+.24*cellRandom(ix,iz,k*7+4,st.seed));
    this.mesh.setColorAt(n,this.tint);
    if(this.litter.visible&&litterN<this.litter.instanceMatrix.count&&patch<.53&&cellRandom(ix,iz,k*7+6,st.seed)<.17){
     const size=.6+cellRandom(ix,iz,k*7+4,st.seed)*.8;
     this.groundNormal.set(-sx,1,-sz).normalize();
     d.position.set(x,y+.018,z);d.quaternion.setFromUnitVectors(up,this.groundNormal);
     d.rotateY(cellRandom(ix,iz,k*7+3,st.seed)*Math.PI*2);d.scale.setScalar(size);d.updateMatrix();
     this.litter.setMatrixAt(litterN,d.matrix);
     this.tint.setRGB(.26+.16*patch,.13+.14*patch,.065+.07*patch);
     this.litter.setColorAt(litterN++,this.tint);
    }
    d.position.set(x,y,z);d.rotation.set(0,cellRandom(ix,iz,k*7+3,st.seed)*Math.PI*2,0);d.scale.set(scale*(.8+.4*patch),scale,scale*(.8+.4*patch));d.updateMatrix();this.mesh.setMatrixAt(n++,d.matrix);
   }
  }
  this.litter.count=litterN;this.litter.instanceMatrix.needsUpdate=true;if(this.litter.instanceColor)this.litter.instanceColor.needsUpdate=true;
  this.mesh.count=n;this.mesh.instanceMatrix.needsUpdate=true;if(this.mesh.instanceColor)this.mesh.instanceColor.needsUpdate=true;
  Object.assign(this.stats,{rebuilds:this.stats.rebuilds+1,candidates,heightProbes,instances:n,litterInstances:litterN,rebuildMs:performance.now()-started});
 }
 dispose(){this.mesh.geometry.dispose();(this.mesh.material as THREE.Material).dispose();this.litter.geometry.dispose();(this.litter.material as THREE.Material).dispose();}
}
export interface GraphicsContext { scene:THREE.Scene;sky:SkyRig;renderer:THREE.WebGLRenderer;game:Game;software:boolean;enabled:boolean }
export class GraphicsArt {
 private readonly cover?:GroundCover;private readonly ambient?:THREE.AmbientLight;private readonly fill?:THREE.DirectionalLight;private lastTier='';private wetAt=-1;readonly post=new PostGuard();
 constructor(privateCtx:GraphicsContext){this.ctx=privateCtx;nextGraphics.value=privateCtx.enabled?1:0;
  if(!privateCtx.enabled)return;
  this.ambient=privateCtx.scene.children.find(x=>x instanceof THREE.AmbientLight) as THREE.AmbientLight|undefined;
  this.fill=privateCtx.scene.children.find(x=>x instanceof THREE.DirectionalLight&&x!==privateCtx.sky.sun) as THREE.DirectionalLight|undefined;
  if(!privateCtx.software){this.cover=new GroundCover();privateCtx.scene.add(this.cover.mesh,this.cover.litter);}
 }
 /** Read-only snapshot for QA/bench consumers, independent of game state. */
 get coverStats(){return this.cover?{...this.cover.stats}:null;}
 private readonly ctx:GraphicsContext;
 /** Call after legacy sky/weather/exposure/fog updates and before rendering. Does not own game state. */
 frame(terrain:THREE.Mesh,water:THREE.Group,p:THREE.Vector3,q:Q,soft:boolean,grass?:THREE.InstancedMesh){
  const c=this.ctx;if(!c.enabled)return;if(grass)setGrassArt(grass,true);installTerrainArt(terrain);installWaterArt(water);
  const day=Math.max(0,Math.sin((c.game.state.timeOfDay-.25)*Math.PI*2)),night=1-Math.min(1,day/.1),t=art.common;
  // Retain original weather/flash/palette; adjust existing intensities, not replace weather.
  coverSun.value.copy(c.sky.sun.position).sub(c.sky.sun.target.position).normalize();
  coverRain.value=THREE.MathUtils.clamp(fx.rain.value,0,1);
  // Client-side visual wetness only; no persistent gameplay or per-object state.
  const now=performance.now()/1000,wet=surfaceMoisture.value;
  const dt=this.wetAt<0?0:Math.min(1,Math.max(0,now-this.wetAt));
  if(this.wetAt<0)wet.setScalar(THREE.MathUtils.clamp(fx.wet.value,0,1));
  this.wetAt=now;
  const rain=coverRain.value,dayHeat=.55+.45*fx.day.value;
  for(let i=0;i<4;i++){
   // grass, soil, rock, sand: seconds of visual drying, intentionally distinct.
   const rate=(i===0?.035:i===1?.009:i===2?.065:.025)*dayHeat;
   const soak=rain*.22,lambda=soak+rate;
   const equilibrium=soak/lambda;
   wet.setComponent(i,THREE.MathUtils.clamp(equilibrium+(wet.getComponent(i)-equilibrium)*Math.exp(-lambda*dt),0,1));
  }
  const phase=c.game.state.timeOfDay;
  coverDew.value=(1-THREE.MathUtils.smoothstep(Math.abs(phase-.25),.025,.13))*(.45+.55*fx.wet.value);
  const daylight=THREE.MathUtils.smoothstep(day,0,.18);
  c.sky.sun.intensity*=THREE.MathUtils.lerp(t.nightSun/.7,t.daySun/2.55,daylight);
  c.sky.hemi.intensity*=.72;
  if(this.ambient)this.ambient.intensity=(1-night)*t.dayAmbient+night*.19;
  if(this.fill)this.fill.intensity=(1-night)*t.dayFill+night*.18;
  // Preserve the frame's weather grade instead of overwriting it.
  c.renderer.toneMappingExposure*=t.dayExposure;
  if(c.scene.fog instanceof THREE.FogExp2)c.scene.fog.density=fogTarget(c.game.state.weather,day>.05&&day<.35?1:0);
  const tier=q+':'+soft;
  if(this.lastTier!==tier){this.lastTier=tier;const v=shadowSettings(q,soft),s=c.sky.sun.shadow,cam=s.camera;
   if(s.mapSize.x!==v.size){s.map?.dispose();s.map=null;s.mapSize.set(v.size,v.size);}
   cam.left=cam.bottom=-v.span/2;cam.right=cam.top=v.span/2;cam.updateProjectionMatrix();s.bias=v.bias;s.normalBias=v.normalBias;
  }
  if(c.renderer.shadowMap.enabled)snap(c.sky.sun);
  this.cover?.update(c.game,p,q,!soft);
  if(this.cover){const litterMat=this.cover.litter.material as THREE.MeshStandardMaterial;
   const wetness=surfaceMoisture.value.y;
   litterMat.roughness=THREE.MathUtils.lerp(.93,.55,wetness);
   litterMat.color.setScalar(1-.23*wetness);
  }
 }
 dispose(){if(this.cover){this.ctx.scene.remove(this.cover.mesh,this.cover.litter);this.cover.dispose();}nextGraphics.value=0;}
}
