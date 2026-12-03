import * as THREE from 'three';
import { assetUrl } from '../ui/art';
import { regionModel, setRegionAudioSample, PROFILES, layerBudget, type RegionStateModel, type RegionId } from './region-model';
export {setRegionState,regionModel} from './region-model';

export interface RegionSurface {x:number;y:number;z:number;width:number;height:number;rx:number;ry:number;rz?:number;id:RegionId}
export interface RegionWorld {scene:THREE.Scene; sun:THREE.DirectionalLight; hemi:THREE.HemisphereLight; skyUniforms?:Record<string,THREE.IUniform>; heightAt:(x:number,z:number)=>number; waterLevel:()=>number; waterRoot?:()=>THREE.Object3D; /** optional real G4 particles and fauna view adapter; no authoritative spawn */ useG4Butterflies?:boolean; onWildlifeVisual?:(id:RegionId|null,clear:number,wave:number)=>void;}
export interface RegionFrame {x:number;z:number;dt:number;previousCalls:number;low:boolean;night?:boolean}
interface Card { x:number;y:number;z:number;w:number;h:number;rx:number;ry:number;rz:number;tile:number;kind:number;alpha:number;id:RegionId }
const GROUND_CAP=56,CARD_CAP=96;
const hash=(x:number,z:number,s:number)=>{let a=Math.imul(x,374761393)^Math.imul(z,668265263)^Math.imul(s,1274126177);a=Math.imul(a^(a>>>13),1274126177);return ((a^(a>>>16))>>>0)/4294967296;};
const vertex=`attribute vec4 iPaint;varying vec2 vAtlas;varying float vAlpha;varying float vDepth;uniform float time;
void main(){float kind=iPaint.y;float tile=iPaint.x;vec4 center=instanceMatrix*vec4(0.,0.,0.,1.);vec4 p;
if(kind<.5){p=modelViewMatrix*instanceMatrix*vec4(position,1.);}else{vec2 q=position.xy*vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
if(kind>2.5&&kind<3.5){q.x*=.42+.58*abs(cos(time*7.+iPaint.w));center.x+=sin(time*.75+iPaint.w)*.65;center.y+=sin(time*1.4+iPaint.w)*.22;center.z+=cos(time*.7+iPaint.w)*.6;}
else if(kind>1.5&&kind<2.5){center.x+=sin(time*.26+iPaint.w)*.55;center.z+=cos(time*.21+iPaint.w)*.5;}
else if(kind>4.5){q.y*=.68+.32*abs(sin(time*5.+iPaint.w));center.x+=sin(time*.35+iPaint.w)*3.;center.z+=cos(time*.35+iPaint.w)*3.;center.y+=sin(time*.9+iPaint.w)*.38;}
else if(kind>3.5){center.y+=sin(time*1.2+iPaint.w)*.28;}
else{q.x+=max(0.,position.y+.5)*sin(time*1.1+iPaint.w)*.035;}
p=modelViewMatrix*center;p.xy+=q;}
vAtlas=(vec2(mod(tile,4.),3.-floor(tile/4.))+mix(vec2(.018),vec2(.982),uv))/4.;vAlpha=iPaint.z;vDepth=max(0.,-p.z);gl_Position=projectionMatrix*p;}`;
const fragment=`uniform sampler2D atlas;uniform vec3 fogColor;uniform float fogDensity;uniform float shade;varying vec2 vAtlas;varying float vAlpha;varying float vDepth;void main(){vec4 c=texture2D(atlas,vAtlas);float a=c.a*vAlpha;if(a<.012)discard;vec3 col=c.rgb*shade;float f=1.-exp(-fogDensity*fogDensity*vDepth*vDepth);gl_FragColor=vec4(mix(col,fogColor,f),a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
class Batch {
 readonly mesh:THREE.InstancedMesh<THREE.PlaneGeometry,THREE.ShaderMaterial>; readonly attrs:THREE.InstancedBufferAttribute; private readonly temp=new THREE.Object3D();
 constructor(tex:THREE.Texture,capacity:number,order:number){const geo=new THREE.PlaneGeometry(1,1);this.attrs=new THREE.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(THREE.DynamicDrawUsage);geo.setAttribute('iPaint',this.attrs);const m=new THREE.ShaderMaterial({uniforms:{atlas:{value:tex},time:{value:0},fogColor:{value:new THREE.Color()},fogDensity:{value:0},shade:{value:1}},vertexShader:vertex,fragmentShader:fragment,transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:order===2,polygonOffsetFactor:-2});m.forceSinglePass=true;this.mesh=new THREE.InstancedMesh(geo,m,capacity);this.mesh.name=order===2?'g6-region-decals':'g6-region-flora-fog';this.mesh.count=0;this.mesh.renderOrder=order;this.mesh.frustumCulled=false;this.mesh.visible=false;this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);}
 rebuild(cards:readonly Card[]):void {this.mesh.count=Math.min(this.attrs.count,cards.length);for(let i=0;i<this.mesh.count;i++){const c=cards[i]!;this.temp.position.set(c.x,c.y,c.z);this.temp.rotation.set(c.rx,c.ry,c.rz);this.temp.scale.set(c.w,c.h,1);this.temp.updateMatrix();this.mesh.setMatrixAt(i,this.temp.matrix);this.attrs.setXYZW(i,c.tile,c.kind,0,i*2.399);}this.mesh.instanceMatrix.needsUpdate=true;this.attrs.needsUpdate=true;}
 frame(cards:readonly Card[],model:RegionStateModel,time:number,enabled:boolean,night:boolean,fog:THREE.FogExp2|null):boolean {let visible=false;for(let i=0;i<this.mesh.count;i++){const c=cards[i]!,s=model.sample(c.x,c.z);let a=0;if(s.id===c.id){if(c.kind===0||c.tile===12||c.tile===13)a=s.murk*c.alpha;else if(c.tile===15)a=(night?s.clear*.65:0)+s.wave*.9;else a=s.clear*c.alpha*((c.tile===14||c.kind===5)&&night?0:1);}a=Math.min(1,a);this.attrs.setZ(i,a);if(a>.015)visible=true;}this.attrs.needsUpdate=true;const u=this.mesh.material.uniforms;u.time!.value=time;u.shade!.value=night?.62:1;u.fogDensity!.value=fog?.density??0;if(fog)(u.fogColor!.value as THREE.Color).copy(fog.color);return this.mesh.visible=enabled&&visible;}
 dispose(){this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mesh.material.dispose();this.mesh.dispose();}
}
export class RegionView {
 readonly group=new THREE.Group();private readonly tex:THREE.Texture;private readonly ground:Batch;private readonly cards:Batch;private terrainCards:Card[]=[];private spriteCards:Card[]=[];private surfaces:RegionSurface[]=[];private cx=Infinity;private cz=Infinity;private revision=-1;private time=0;private ownCalls=0;private disposed=false;private loaded=false;private undo:(()=>void)[]=[];private lastWildlife='';private readonly tmpColor=new THREE.Color();
 private readonly world:RegionWorld;private readonly model:typeof regionModel;constructor(world:RegionWorld,model=regionModel){this.world=world;this.model=model;this.tex=new THREE.TextureLoader().load(assetUrl('painted/g6/region-atlas.png'),()=>{if(!this.disposed)this.loaded=true;},undefined,()=>{this.loaded=false;});this.tex.colorSpace=THREE.SRGBColorSpace;this.tex.minFilter=THREE.LinearFilter;this.tex.magFilter=THREE.LinearFilter;this.tex.generateMipmaps=false;this.ground=new Batch(this.tex,GROUND_CAP,2);this.cards=new Batch(this.tex,CARD_CAP,3);this.group.name='g6-region';this.group.add(this.ground.mesh,this.cards.mesh);world.scene.add(this.group);}
 setSurfaces(surfaces:readonly RegionSurface[]):void {this.surfaces=surfaces.filter(s=>[s.x,s.y,s.z,s.width,s.height,s.rx,s.ry,s.rz??0].every(Number.isFinite)&&s.width>0&&s.height>0).map(s=>({...s}));this.revision=-1;}
 private rebuild(x:number,z:number):void {this.cx=Math.floor(x/8)*8;this.cz=Math.floor(z/8)*8;this.revision=this.model.revision;const ground:Card[]=[],sprites:Card[]=[];const water=this.world.waterLevel();const base=(x:number,y:number,z:number,w:number,h:number,tile:number,kind:number,id:RegionId,alpha=1,rx=0,ry=0,rz=0):Card=>({x,y,z,w,h,tile,kind,id,alpha,rx,ry,rz});
 for(const s of this.surfaces.filter(s=>Math.hypot(s.x-x,s.z-z)<28).sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z)).slice(0,24)){ground.push(base(s.x,s.y,s.z,s.width,s.height,PROFILES[s.id].dry,0,s.id,.92,s.rx,s.ry,s.rz??0));}
 const originX=Math.floor(x/4),originZ=Math.floor(z/4);const positions:{ix:number;iz:number;px:number;pz:number;dist:number}[]=[];
 for(let a=-6;a<=6;a++)for(let b=-6;b<=6;b++){const ix=originX+a,iz=originZ+b,px=ix*4+hash(ix,iz,1)*3.5,pz=iz*4+hash(ix,iz,2)*3.5;positions.push({ix,iz,px,pz,dist:Math.hypot(px-x,pz-z)});}positions.sort((a,b)=>a.dist-b.dist);
 for(const {ix,iz,px,pz,dist} of positions){if(dist>26)continue;const s=this.model.sample(px,pz);if(!s.id)continue;const id=s.id,p=PROFILES[id],y=this.world.heightAt(px,pz);if(!Number.isFinite(y))continue;const r=hash(ix,iz,3);const dry=y>water+.06;const hX=(this.world.heightAt(px+.25,pz)-this.world.heightAt(px-.25,pz))/.5,hZ=(this.world.heightAt(px,pz+.25)-this.world.heightAt(px,pz-.25))/.5;
 if(dry&&ground.length<GROUND_CAP&&Math.hypot(hX,hZ)<.16&&r<.66){const w=1.1+hash(ix,iz,6)*1.2;ground.push(base(px,y+.045,pz,w,w,p.dry,0,id,.85,-Math.PI/2,0,hash(ix,iz,7)*Math.PI*2));}
 if(dry&&sprites.length<CARD_CAP-5&&r<.52&&dist<24){const h=.5+hash(ix,iz,4)*.65;const tile=p.flowers[Math.min(p.flowers.length-1,Math.floor(hash(ix,iz,5)*p.flowers.length))]!;sprites.push(base(px,y+h*.45,pz,h*.85,h,12,1,id,.95),base(px,y+h*.45,pz,h*.85,h,tile,1,id,1));}
 if(sprites.length<CARD_CAP-2&&hash(ix,iz,8)<.22&&dist<25){const fy=Math.max(y,water);sprites.push(base(px,fy+1.1,pz,4.4+hash(ix,iz,9)*2,2.5,13,2,id,.85));if(dry&&!this.world.useG4Butterflies&&hash(ix,iz,10)>.45)sprites.push(base(px,fy+1.5,pz,.36,.36,14,3,id,.95));}
 if(sprites.length<CARD_CAP-1&&hash(ix,iz,12)<.035&&dist>6){sprites.push(base(px,Math.max(y,water)+5.2,pz,1.2,.72,0,5,id,.95));}
 if(sprites.length<CARD_CAP&&hash(ix,iz,11)<.14&&dist<24){sprites.push(base(px,Math.max(y,water)+.5,pz,.6,.6,15,4,id,.75));}
 if(ground.length>=GROUND_CAP&&sprites.length>=CARD_CAP)break;
 }
 this.terrainCards=ground;this.spriteCards=sprites;this.ground.rebuild(ground);this.cards.rebuild(sprites);
 }
 /** Call before rendering, AFTER old sky/weather/fog. Always pair with endFrame() in finally. */
 beginFrame(f:RegionFrame):void {if(this.disposed)return;this.endFrame();this.time+=Math.max(0,Math.min(.1,f.dt));this.model.update(f.dt);const s=this.model.sample(f.x,f.z);setRegionAudioSample(s.murk);const key=`${s.id}:${Math.round(s.clear*20)}:${Math.round(s.wave*20)}`;if(key!==this.lastWildlife){this.lastWildlife=key;this.world.onWildlifeVisual?.(s.id,s.clear,s.wave);}
 if(this.revision!==this.model.revision||Math.abs(f.x-this.cx)>10||Math.abs(f.z-this.cz)>10)this.rebuild(f.x,f.z);
 const fog=this.world.scene.fog instanceof THREE.FogExp2?this.world.scene.fog:null;
 const tint=(c:THREE.Color,target:string,k:number)=>{if(k<=0)return;const r=c.r,g=c.g,b=c.b;this.undo.push(()=>c.setRGB(r,g,b));c.lerp(this.tmpColor.set(target),Math.min(1,k));};
 if(s.id){const p=PROFILES[s.id];if(fog){const old=fog.density;this.undo.push(()=>{fog.density=old;});fog.density=Math.max(old,old+s.murk*.024);tint(fog.color,p.fog,s.murk*.76);}
 tint(this.world.sun.color,p.fog,s.murk*.43);tint(this.world.sun.color,p.light,s.clear*.20+s.wave*.25);tint(this.world.hemi.color,p.fog,s.murk*.40);tint(this.world.hemi.groundColor,p.ground,s.clear*.26);tint(this.world.hemi.groundColor,'#67526f',s.murk*.62);const sun=this.world.sun,hemi=this.world.hemi,si=sun.intensity,hi=hemi.intensity;this.undo.push(()=>{sun.intensity=si;hemi.intensity=hi;});sun.intensity*=1-.38*s.murk;hemi.intensity*=1-.20*s.murk;hemi.intensity+=.20*s.wave;
 for(const k of ['topColor','midColor','bottomColor']){const c=this.world.skyUniforms?.[k]?.value;if(c instanceof THREE.Color)tint(c,p.fog,s.murk*.32);}
 const surface=this.world.waterRoot?.()?.getObjectByName('water-surface');if(surface instanceof THREE.Mesh&&surface.material instanceof THREE.ShaderMaterial){const a=surface.material.uniforms.uShallow?.value,b=surface.material.uniforms.uDeep?.value;if(a instanceof THREE.Color)tint(a,'#77708d',s.murk*.75);if(b instanceof THREE.Color)tint(b,'#39304b',s.murk*.67);}
 }
 const budget=this.loaded?layerBudget(f.previousCalls,this.ownCalls,f.low):0;
 const n1=this.ground.frame(this.terrainCards,this.model,this.time,budget>=2,!!f.night,fog),n2=this.cards.frame(this.spriteCards,this.model,this.time,budget>=1,!!f.night,fog);this.ownCalls=Number(n1)+Number(n2);
 }
 endFrame(){for(let i=this.undo.length-1;i>=0;i--)this.undo[i]!();this.undo.length=0;}
 stats(){return {ready:this.loaded,decals:this.terrainCards.length,cards:this.spriteCards.length,drawCallsEstimate:this.ownCalls,trianglesUpper:2*(this.terrainCards.length+this.spriteCards.length)};}
 dispose(){if(this.disposed)return;this.endFrame();this.disposed=true;this.group.removeFromParent();this.ground.dispose();this.cards.dispose();this.tex.dispose();setRegionAudioSample(0);this.world.onWildlifeVisual?.(null,0,0);}
}
