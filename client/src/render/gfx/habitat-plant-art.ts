/** Low-poly native-looking plant silhouettes. Single vertex-colour mesh per species.
 * Root y=0, no transparent textures, deterministic variation, no runtime geometry edits.
 */
import * as THREE from 'three';
import type {PlantKind} from './habitat-art-data.mjs';
type V=[number,number,number];
const TAU=Math.PI*2,GOLDEN=2.399963229728653;
const rgb=new THREE.Color();
class Plant {
 private p:number[]=[];private c:number[]=[];
 tri(a:V,b:V,c:V,hex:number){rgb.setHex(hex);for(const v of [a,b,c]){this.p.push(...v);this.c.push(rgb.r,rgb.g,rgb.b);}}
 leaf(a:V,b:V,w:number,col:number){
  const dx=b[0]-a[0],dz=b[2]-a[2],l=Math.hypot(dx,dz)||1;
  const sx=Math.abs(dx)+Math.abs(dz)<.0001?w:-dz/l*w,sz=dx/l*w;
  const m:V=[(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5];
  const lft:V=[m[0]+sx,m[1],m[2]+sz],rgt:V=[m[0]-sx,m[1],m[2]-sz],fold:V=[m[0],m[1]+w*.20,m[2]];
  this.tri(a,lft,fold,col);this.tri(lft,b,fold,col);this.tri(b,rgt,fold,col);this.tri(rgt,a,fold,col);
 }
 stem(a:V,b:V,r:number,col:number){
  const d=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]);if(d.lengthSq()<1e-8)return;
  const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());
  for(let i=0;i<5;i++){
   const ring=(p:V,j:number,k:number):V=>{const t=j*TAU/5,v=new THREE.Vector3(Math.cos(t)*r*k,0,Math.sin(t)*r*k).applyQuaternion(q);return [p[0]+v.x,p[1]+v.y,p[2]+v.z];};
   const x=ring(a,i,1),y=ring(a,i+1,1),z=ring(b,i,.70),w=ring(b,i+1,.70);
   this.tri(x,z,y,col);this.tri(y,z,w,col);
  }
 }
 blade(a:V,b:V,c:V,width:number,col:number){
  const dx=c[0]-a[0],dz=c[2]-a[2],l=Math.hypot(dx,dz)||1,sx=-dz/l*width,sz=dx/l*width;
  const p:V=[a[0]+sx,a[1],a[2]+sz],q:V=[a[0]-sx,a[1],a[2]-sz],r:V=[b[0]+sx*.65,b[1],b[2]+sz*.65],s:V=[b[0]-sx*.65,b[1],b[2]-sz*.65];
  this.tri(p,q,r,col);this.tri(q,s,r,col);this.tri(r,s,c,col);
 }
 finish(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();return g;}
}
function radial(a:number,r:number,y:number):V{return [Math.cos(a)*r,y,Math.sin(a)*r];}
export function habitatPlantGeometry(kind:PlantKind):THREE.BufferGeometry{
 const m=new Plant(),green=[0x537748,0x6a8a46,0x87964e,0x3c603a];
 if(kind==='bunchgrass'||kind==='dunegrass'||kind==='sedge'||kind==='reed'||kind==='cattail'){
  const tall=kind==='cattail'||kind==='reed',sand=kind==='dunegrass',wet=kind==='sedge';
  const n=tall?11:wet?17:21,base=tall?1.25:sand?.69:wet?.55:.45;
  for(let i=0;i<n;i++){
   const a=i*GOLDEN,h=base*(.65+(i%7)*.085),r=.18+(i%5)*.055;
   m.blade(radial(a,.018,0),radial(a,r*.35,h*.68),radial(a,r,h),tall?.025:sand?.017:.032,sand?[0x9c965c,0x7e884d,0xb4a873][i%3]!:green[i%4]!);
  }
  if(tall)for(let i=0;i<4;i++){
   const a=i*GOLDEN,x=radial(a,.11,0),h=1.08+i*.12,b:V=[x[0],h,x[2]];
   m.stem(x,b,.012,0x718047);
   if(kind==='cattail')m.stem([b[0],h-.21,b[2]],[b[0],h+.02,b[2]],.046,0x6b4931);
   else for(let j=0;j<5;j++)m.leaf([b[0],h-j*.04,b[2]], [b[0]+Math.cos(j*GOLDEN)*.10,h+.10-j*.035,b[2]+Math.sin(j*GOLDEN)*.10],.018,0xb09d69);
  }
 }else if(kind==='palmetto'){
  for(let i=0;i<7;i++){
   const a=i*GOLDEN,b=radial(a,.27,.48+i%3*.07),tip=radial(a,.66,.36+i%2*.15);
   m.stem([0,.02,0],b,.019,0x697c3d);
   for(let j=0;j<7;j++){
    const x=a+(j-3)*.15,leaf=radial(x,.70-.045*Math.abs(j-3),tip[1]-.035*Math.abs(j-3));
    m.leaf(b,leaf,.046,green[(i+j)%4]!);
   }
  }
 }else if(kind==='fern'){
  for(let i=0;i<7;i++){
   const a=i*GOLDEN,L=.49+(i%3)*.09,pt=(t:number)=>radial(a,t*L,.46*Math.sin(t*Math.PI*.79));
   for(let j=0;j<5;j++){
    const t=.13+j*.17,p=pt(t),q=pt(t+.16);
    for(const s of [-1,1])m.leaf(p,[q[0]-Math.sin(a)*s*.13*(1-t*.6),q[1]-.018,q[2]+Math.cos(a)*s*.13*(1-t*.6)],.031,green[(j+i)%4]!);
   }
  }
 }else if(kind==='wildflower'){
  for(let i=0;i<5;i++){
   const a=i*GOLDEN,b=radial(a,.18,.31+i*.045);
   m.stem(radial(a,.04,0),b,.010,0x526b39);
   m.leaf([b[0]*.6,b[1]*.45,b[2]*.6],radial(a+.4,.22,b[1]*.55),.034,0x638143);
   const colors=[0xe8d9b9,0xd5ad56,0xa98db1,0xe2cc88,0xc18b81];
   for(let j=0;j<6;j++){
    const t=j*TAU/6;m.leaf(b,[b[0]+Math.cos(t)*.060,b[1]+.019,b[2]+Math.sin(t)*.060],.021,colors[i]!);
   }
   m.stem(b,[b[0],b[1]+.018,b[2]],.019,0x9c762e);
  }
 }else if(kind==='lilypad'){
  for(let i=0;i<3;i++){
   const c=radial(i*GOLDEN,.11,.003+i*.002),radius=.12+i*.024;
   for(let j=0;j<10;j++){
    const a=.30+j*(TAU-.55)/10,b=.30+(j+1)*(TAU-.55)/10;
    m.tri(c,[c[0]+Math.cos(b)*radius,c[1],c[2]+Math.sin(b)*radius],[c[0]+Math.cos(a)*radius,c[1],c[2]+Math.sin(a)*radius],green[i]!);
   }
  }
 }else{
  const dead=kind==='deadwood',tree=kind==='sapling',h=dead?.37:tree?1.35:.65;
  if(dead){
   m.stem([-.32,.06,0],[.37,.13,.05],.09,0x77634e);m.stem([-.08,.09,.03],[.03,.27,.23],.045,0x5e5041);
   m.stem([.16,.12,.03],[.25,.35,-.12],.027,0x7f6b52);
  }else{
   m.stem([0,0,0],[.025,h,0],tree?.035:.025,0x796047);
   for(let i=0;i<(tree?14:12);i++){
    const a=i*GOLDEN,y=h*(.28+.63*(i%9)/8),p:V=[0,y,0],tip=radial(a,tree?.32:.30,y+.13);
    m.stem(p,tip,.009,0x6d6240);
    for(let j=0;j<3;j++){
     const leaf=radial(a+(j-1)*.44,tree?.44:.40,y+.22+(j%2)*.05);
     m.leaf(tip,leaf,.065,green[(i+j)%4]!);
    }
   }
  }
 }
 return m.finish();
}
