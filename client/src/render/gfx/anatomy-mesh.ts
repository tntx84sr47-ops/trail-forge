import * as THREE from 'three';
import {humanFace,humanHair,humanTorso,humanLimb,type HumanSculpt} from './human-anatomy-model.ts';
import {horseBody,horseHead,horseLeg,horseMane,BAY,type HorseAnatomyPalette} from './horse-anatomy-model.ts';
import type {Surface} from './anatomy-surface.ts';
import {actorSurfaceMaterial,splitAngularUVSeam} from './actor-surface-material.ts';
import type {ActorSurfaceKind} from './actor-surface-maps.ts';
type Detail='near'|'mid';
export function anatomicalMesh(s:Surface,roughness=.83,kind?:ActorSurfaceKind,detail:Detail='near'):THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>{
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(s.positions,3));
 g.setAttribute('uv',new THREE.Float32BufferAttribute(s.uv,2));
 const colors=new Float32Array(s.colors.length);
 const c=new THREE.Color();
 for(let i=0;i<colors.length;i+=3){c.setRGB(s.colors[i]!,s.colors[i+1]!,s.colors[i+2]!,THREE.SRGBColorSpace);colors.set([c.r,c.g,c.b],i);}
 g.setAttribute('color',new THREE.BufferAttribute(colors,3));g.setIndex(s.indices);g.computeVertexNormals();if(kind&&detail==='near')splitAngularUVSeam(g);g.computeBoundingSphere();
 const m=new THREE.Mesh(g,kind?actorSurfaceMaterial(kind,detail):new THREE.MeshStandardMaterial({vertexColors:true,roughness,metalness:0}));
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
function faceEyes(face:Surface,detail:Detail,iris:string):THREE.Mesh{
 const positions:number[]=[],indices:number[]=[],uv:number[]=[],colors:number[]=[],seg=detail==='near'?64:32;
 const srgb=new THREE.Color(iris).convertLinearToSRGB();
 for(const side of [-1,1]){
   const start=positions.length/3,n=22,m=8;
   for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
     const u=i/n*2-1,v=j/m*2-1,x=side*.057+.028*u,y=.035+.0105*Math.sqrt(Math.max(0,1-u*u))*v;
     const z=faceFront(face,seg,x,y)+.002+Math.max(0,1-u*u-v*v)*.003;
     positions.push(x,y,z);uv.push(i/n,j/m);
     const r=Math.hypot(u*.028,v*.0105*Math.sqrt(Math.max(0,1-u*u)));
     const border=Math.abs(v)>.78||Math.abs(u)>.93;
     const c=border?[.32,.20,.16]:r<.0045?[.06,.045,.038]:r<.009?[srgb.r,srgb.g,srgb.b]:[.83,.79,.72];colors.push(...c);
     if(i<n&&j<m){const k=start+i*(m+1)+j;indices.push(k,k+m+1,k+1,k+1,k+m+1,k+m+2);}
   }
 }
 return anatomicalMesh({positions,indices,uv,colors},.43);
}
export function sculptedFaceGroup(o:HumanSculpt,detail:Detail='near',iris='#56463c',withHair=false):THREE.Group{
 const g=new THREE.Group(),face=humanFace(o,detail);g.name='sculpted-face';
 g.add(anatomicalMesh(face,.62,'skin',detail),faceEyes(face,detail,iris));if(withHair){const hair=humanHair(o,face,detail);if(hair)g.add(anatomicalMesh(hair,.91,'hair',detail));}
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
export function sculptedHorseBody(o:HorseAnatomyPalette=BAY,detail:Detail='near'){return anatomicalMesh(horseBody(o,detail),.78,'coat',detail);}
export function sculptedHorseHead(o:HorseAnatomyPalette=BAY,detail:Detail='near'){return anatomicalMesh(horseHead(o,detail),.78,'coat',detail);}
export function sculptedHorseLeg(hind:boolean,o:HorseAnatomyPalette=BAY,detail:Detail='near'){return anatomicalMesh(horseLeg(hind,o,detail),.79,'coat',detail);}
export function sculptedHorseMane(o:HorseAnatomyPalette=BAY,detail:Detail='near'){return anatomicalMesh(horseMane(o,detail),.91,'hair',detail);}
export function disposeAnatomy(root:THREE.Object3D){
 root.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();}});root.removeFromParent();
}
