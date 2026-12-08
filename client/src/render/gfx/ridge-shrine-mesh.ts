import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ridgeShrinePieces,RIDGE_PALETTE,type RidgePiece } from './ridge-shrine-model.ts';
function archGeometry(p:Extract<RidgePiece,{shape:'arch'}>){
 const a=p.segment*Math.PI/p.segments+.015,b=(p.segment+1)*Math.PI/p.segments-.015;
 const vertices:number[]=[],indices:number[]=[];
 for(const z of [.397-p.depth/2,.397+p.depth/2]){
   for(const [r,t] of [[p.radius,a],[p.radius+p.thickness,a],[p.radius+p.thickness,b],[p.radius,b]])vertices.push(Math.cos(t)*r,p.centerY+Math.sin(t)*r*p.rise,z);
 }
 indices.push(0,2,1,0,3,2,4,5,6,4,6,7);
 for(let j=0;j<4;j++){const k=(j+1)%4;indices.push(j,k,k+4,j,k+4,j+4);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setIndex(indices);g.computeVertexNormals();g.rotateY(p.angle);
 return g;
}
function meshGeometry(p:RidgePiece){
 if(p.shape==='arch')return archGeometry(p);
 if(p.shape==='lathe'){
   const g=new THREE.LatheGeometry(p.profile.map(v=>new THREE.Vector2(v[0]!,v[1]!)),p.sides);
   g.rotateY(p.angle);g.translate(p.x,0,p.z);return g;
 }
 const g=p.shape==='gem'?new THREE.OctahedronGeometry(.5,0):new THREE.BoxGeometry(1,1,1);
 g.scale(p.w,p.h,p.d);g.rotateY(p.angle);g.translate(p.x,p.y,p.z);return g;
}
function stoneTexture(){
 const n=128,bytes=new Uint8Array(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const u=x/n*Math.PI*2,v=y/n*Math.PI*2;
   const h=Math.sin(u*5+Math.sin(v*3)*1.4)*Math.cos(v*7+Math.sin(u*2))*.5+Math.sin(u*29+v*19)*.22+Math.sin(u*13-v*31)*.17;
   const val=Math.round(128+h*45),i=(y*n+x)*4;bytes[i]=bytes[i+1]=bytes[i+2]=val;bytes[i+3]=255;
 }
 const t=new THREE.DataTexture(bytes,n,n);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}
/** Full architectural shell: two material batches, per-vertex stone hue
 * variation, tiled bump texture. Original crystal and light driver remain. */
export function createRidgeShrineShell():THREE.Group{
 const root=new THREE.Group();root.name='art-ridge-shrine-shell';
 const pieces=ridgeShrinePieces();
 for(const metal of [false,true]){
   const parts:THREE.BufferGeometry[]=[];
   for(const p of pieces){
     if((p.color==='bronze'||p.color==='gold')!==metal)continue;
     const original=meshGeometry(p),g=original.index?original.toNonIndexed():original;if(g!==original)original.dispose();
     const pos=g.attributes.position,n=pos.count,colors=new Float32Array(n*3),uv=new Float32Array(n*2);
     const c=new THREE.Color(RIDGE_PALETTE[p.color]);
     for(let i=0;i<n;i++){
       const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),k=metal?1:1+.065*Math.sin(x*9+Math.sin(y*8))*Math.cos(z*11+y*4);
       colors.set([c.r*k,c.g*k,c.b*k],i*3);
       // Stable local projected UV on dominant face, not per-primitive stretch.
       const norm=g.attributes.normal,ax=Math.abs(norm.getX(i)),ay=Math.abs(norm.getY(i)),az=Math.abs(norm.getZ(i));
       uv[i*2]=(ay>=Math.max(ax,az)?x:ax>az?z:x)*1.7;
       uv[i*2+1]=(ay>=Math.max(ax,az)?z:y)*1.7;
     }
     g.setAttribute('color',new THREE.BufferAttribute(colors,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));parts.push(g);
   }
   const geo=mergeGeometries(parts,false);for(const g of parts)g.dispose();if(!geo)continue;
   const texture=metal?null:stoneTexture();
   const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:metal?.42:.84,metalness:metal?.52:.02,bumpMap:texture,bumpScale:metal?0:.025,side:THREE.DoubleSide});
   const mesh=new THREE.Mesh(geo,material);mesh.castShadow=false;mesh.receiveShadow=true;mesh.raycast=()=>{};root.add(mesh);
 }
 return root;
}
export function disposeRidgeShrineShell(root:THREE.Group){
 root.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();const m=o.material as THREE.MeshStandardMaterial;m.bumpMap?.dispose();m.dispose();}});root.removeFromParent();
}
