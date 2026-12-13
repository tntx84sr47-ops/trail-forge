import * as THREE from 'three';
import {humanFace,humanHair,humanTorso,humanLimb,type HumanSculpt} from './human-anatomy-model.ts';
import {horseBody,horseHead,horseLeg,horseMane,horseTail,BAY,type HorseAnatomyPalette} from './horse-anatomy-model.ts';
import type {Surface} from './anatomy-surface.ts';
import {actorSurfaceMaterial,splitAngularUVSeam} from './actor-surface-material.ts';
import type {ActorSurfaceKind} from './actor-surface-maps.ts';
type Detail='near'|'mid';
type HorseDetail='near'|'mid'|'far';
export function anatomicalMesh(s:Surface,roughness=.83,kind?:ActorSurfaceKind,detail:HorseDetail='near'):THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>{
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(s.positions,3));
 g.setAttribute('uv',new THREE.Float32BufferAttribute(s.uv,2));
 const colors=new Float32Array(s.colors.length);
 const c=new THREE.Color();
 for(let i=0;i<colors.length;i+=3){c.setRGB(s.colors[i]!,s.colors[i+1]!,s.colors[i+2]!,THREE.SRGBColorSpace);colors.set([c.r,c.g,c.b],i);}
 g.setAttribute('color',new THREE.BufferAttribute(colors,3));g.setIndex(s.indices);g.computeVertexNormals();if(kind&&detail==='near')splitAngularUVSeam(g);g.computeBoundingSphere();
 const m=new THREE.Mesh(g,kind?actorSurfaceMaterial(kind,detail==='far'?'mid':detail):new THREE.MeshStandardMaterial({vertexColors:true,roughness,metalness:0}));
 m.name='anatomy-art';m.castShadow=true;m.receiveShadow=true;return m;
}
/** Query front skin at a given x,y from the actual sampled rings.
 * Both the eyes and eyelid border follow the continuous surface. */
function faceFront(s:Surface,segments:number,x:number,y:number):number{
 const rings=(s.positions.length/3-2)/segments;
 const at=(i:number)=>{
   let z=-Infinity;
   for(let j=0;j<segments;j++){
     const a=(i*segments+j)*3,b=(i*segments+(j+1)%segments)*3;
     const ax=s.positions[a]!,bx=s.positions[b]!;
     if(x<Math.min(ax,bx)||x>Math.max(ax,bx)||Math.abs(ax-bx)<1e-9)continue;
     const t=(x-ax)/(bx-ax);z=Math.max(z,s.positions[a+2]!*(1-t)+s.positions[b+2]!*t);
   }
   return Number.isFinite(z)?z:0;
 };
 for(let i=0;i<rings-1;i++){
   const a=s.positions[i*segments*3+1]!,b=s.positions[(i+1)*segments*3+1]!;
   if(y>=a&&y<=b){const t=(y-a)/Math.max(1e-6,b-a);return at(i)*(1-t)+at(i+1)*t;}
 }
 return 0;
}
/** Anatomically smaller eye aperture, separate glossy corneal surface and
 * skin-toned eyelid rim. Iris detail is vertex-painted at near distance.
 * No fake blinking or gaze state; those belong to facial animation later. */
function faceEyes(face:Surface,detail:Detail,iris:string,skin:string,mature:boolean):THREE.Group{
 const group=new THREE.Group(),seg=detail==='near'?64:32;
 const srgb=new THREE.Color(iris).convertLinearToSRGB();
 const tone=new THREE.Color(skin).convertLinearToSRGB();
 const white:Surface={positions:[],indices:[],uv:[],colors:[]},lids:Surface={positions:[],indices:[],uv:[],colors:[]};
 const n=detail==='near'?40:20,m=detail==='near'?18:10;
 const halfW=.0168,halfH=mature?.0062:.0075;
 function put(s:Surface,x:number,y:number,z:number,c:number[],u:number,v:number){s.positions.push(x,y,z);s.colors.push(...c);s.uv.push(u,v);}
 for(const side of [-1,1]){
   const start=white.positions.length/3;
   // Surface coordinates follow actual sampled face, with a small convex
   // bulge for the wet exposed eyeball rather than two black spherical beads.
   for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
     const u=i/n*2-1,v=j/m*2-1,arc=Math.sqrt(Math.max(.0001,1-u*u));
     const x=side*.057+halfW*u,y=.035+side*u*.0018+halfH*arc*v;
     const z=faceFront(face,seg,x,y)+.0017+.0042*Math.max(0,1-u*u-v*v);
     const dx=u*halfW,dy=v*halfH*arc,r=Math.hypot(dx,dy),a=Math.atan2(dy,dx);
     const irisR=.0062,pupil=.0026;
     const fibre=.12*Math.sin(a*31+r*1100)+.07*Math.cos(a*17-r*740);
     let c:number[];
     if(r<pupil)c=[.025,.021,.018];
     else if(r<irisR){const border=r>irisR*.84?.65:1;const q=(.88+fibre)*border;c=[srgb.r*q,srgb.g*q,srgb.b*q];}
     else{const corner=Math.abs(u)**5;c=[.86-.14*corner,.84-.23*corner,.79-.19*corner];}
     put(white,x,y,z,c,i/n,j/m);
     if(i<n&&j<m){const k=start+i*(m+1)+j;white.indices.push(k,k+m+1,k+1,k+1,k+m+1,k+m+2);}
   }
   for(const upper of [-1,1]){
     const start=lids.positions.length/3;
     for(let i=0;i<=n;i++){
       const u=i/n*2-1,arc=Math.sqrt(Math.max(.0001,1-u*u)),x=side*.057+halfW*u;
       const y0=.035+side*u*.0018+upper*halfH*arc;
       for(let j=0;j<3;j++){
         const t=j/2,y=y0+upper*t*(upper===1?.0040:.0028)*arc;
         const z=faceFront(face,seg,x,y)+.0022+.0008*Math.sin(t*Math.PI)*arc;
         const k=j===0?.58:j===1?.93:1;
         const c=[tone.r*k,tone.g*k*(j===0?.85:1),tone.b*k*(j===0?.82:1)];
         put(lids,x,y,z,c,i/n,t);
       }
       if(i<n)for(let j=0;j<2;j++){const k=start+i*3+j;if(upper===1)lids.indices.push(k,k+3,k+1,k+1,k+3,k+4);else lids.indices.push(k,k+1,k+3,k+1,k+4,k+3);}
     }
   }
 }
 const eye=anatomicalMesh(white,.19),rim=anatomicalMesh(lids,.63);
 eye.material.side=rim.material.side=THREE.DoubleSide;
 eye.name='art-eyeball';rim.name='art-eyelids';eye.castShadow=false;rim.castShadow=false;group.add(eye,rim);return group;
}
export function sculptedFaceGroup(o:HumanSculpt,detail:Detail='near',iris='#56463c',withHair=false):THREE.Group{
 const g=new THREE.Group(),face=humanFace(o,detail);g.name='sculpted-face';
 const skinMesh=anatomicalMesh(face,.62,'skin',detail);skinMesh.name='art-face-skin';g.add(skinMesh,faceEyes(face,detail,iris,o.skin,o.age==='mature'));if(withHair){const hair=humanHair(o,face,detail);if(hair)g.add(anatomicalMesh(hair,.91,'hair',detail));}
 // Ears have a concave inner surface suggested by a smaller darker fold.
 for(const s of [-1,1]){
  const outer=new THREE.Mesh(new THREE.SphereGeometry(1,12,10),new THREE.MeshStandardMaterial({color:o.skin,roughness:.67}));
  outer.scale.set(.021,.041,.026);outer.position.set(s*.137,-.012,-.005);outer.rotation.z=s*.13;g.add(outer);
  const inner=new THREE.Mesh(new THREE.SphereGeometry(1,8,6),new THREE.MeshStandardMaterial({color:o.skin,roughness:.78}));
  inner.material.color.multiplyScalar(.74);inner.scale.set(.010,.025,.013);inner.position.set(s*.149,-.012,.007);g.add(inner);
 }
 return g;
}
export function sculptedHumanTorso(o:HumanSculpt,detail:Detail='near'){return anatomicalMesh(humanTorso(o,detail),.83,'linen',detail);}
export function sculptedHumanLimb(o:HumanSculpt,kind:Parameters<typeof humanLimb>[1],detail:Detail='near'){return anatomicalMesh(humanLimb(o,kind,detail),.83,'linen',detail);}
export function sculptedHorseBody(o:HorseAnatomyPalette=BAY,detail:HorseDetail='near'){return anatomicalMesh(horseBody(o,detail),.78,'coat',detail);}
export function sculptedHorseHead(o:HorseAnatomyPalette=BAY,detail:HorseDetail='near'){return anatomicalMesh(horseHead(o,detail),.78,'coat',detail);}
export function sculptedHorseLeg(hind:boolean,o:HorseAnatomyPalette=BAY,detail:HorseDetail='near'){return anatomicalMesh(horseLeg(hind,o,detail),.79,'coat',detail);}
export function sculptedHorseMane(o:HorseAnatomyPalette=BAY,detail:HorseDetail='near'){return anatomicalMesh(horseMane(o,detail),.91,'hair',detail);}
export function sculptedHorseTail(o:HorseAnatomyPalette=BAY,detail:HorseDetail='near'){return anatomicalMesh(horseTail(o,detail),.91,'hair',detail);}
export function disposeAnatomy(root:THREE.Object3D){
 root.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();}});root.removeFromParent();
}
