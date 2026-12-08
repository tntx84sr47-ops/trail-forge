import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { matFor } from './materials.ts';

export const ARMOR_FAMILIES = ['t1_trail','t2_quilt','t3_mail','t4_lamellar','t5_composite','quest_roman','quest_greek','quest_byzantine','quest_warden'] as const;
export type ArmorFamily = typeof ARMOR_FAMILIES[number];
export type ArmorPiece = 'head'|'chest'|'legs'|'hands'|'feet';
type Style = 'cloth'|'quilt'|'mail'|'lamellar'|'plate'|'bronze';
interface Recipe { style:Style; fabric:string; leather:string; metal:string; helmet:'cap'|'round'|'cheek'|'conic'|'open'; greaves:boolean; shoulders:boolean }
const recipes:Record<ArmorFamily,Recipe> = {
 t1_trail:{style:'cloth',fabric:'#a49b7c',leather:'#735439',metal:'#8c8b80',helmet:'cap',greaves:false,shoulders:false},
 t2_quilt:{style:'quilt',fabric:'#9b8052',leather:'#624733',metal:'#8e8c7e',helmet:'cap',greaves:false,shoulders:true},
 t3_mail:{style:'mail',fabric:'#767b61',leather:'#574738',metal:'#8a918f',helmet:'round',greaves:true,shoulders:false},
 t4_lamellar:{style:'lamellar',fabric:'#78614c',leather:'#594132',metal:'#8d8c7d',helmet:'conic',greaves:true,shoulders:true},
 t5_composite:{style:'plate',fabric:'#535f57',leather:'#4a3c32',metal:'#a4aaa4',helmet:'round',greaves:true,shoulders:true},
 quest_roman:{style:'mail',fabric:'#934f3d',leather:'#6b4531',metal:'#92958d',helmet:'cheek',greaves:false,shoulders:false},
 quest_greek:{style:'bronze',fabric:'#c0b394',leather:'#75523a',metal:'#b4975e',helmet:'open',greaves:true,shoulders:false},
 quest_byzantine:{style:'lamellar',fabric:'#79574d',leather:'#664c39',metal:'#9b8c68',helmet:'conic',greaves:false,shoulders:true},
 quest_warden:{style:'quilt',fabric:'#767f60',leather:'#66503a',metal:'#92968b',helmet:'round',greaves:false,shoulders:false},
};
type Part={geometry:THREE.BufferGeometry; material:THREE.Material};
const matrix=new THREE.Matrix4();
const p=new THREE.Vector3(), q=new THREE.Quaternion(), scale=new THREE.Vector3();
const e=new THREE.Euler();
function add(parts:Part[],geometry:THREE.BufferGeometry,material:THREE.Material,x:number,y:number,z:number,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0){
 p.set(x,y,z);q.setFromEuler(e.set(rx,ry,rz));scale.set(sx,sy,sz);
 geometry.applyMatrix4(matrix.compose(p,q,scale));parts.push({geometry,material});
}
function sphere(a:Part[],m:THREE.Material,x:number,y:number,z:number,sx:number,sy:number,sz:number,top=false){
 add(a,new THREE.SphereGeometry(1,16,10,0,Math.PI*2,0,top?Math.PI/2:Math.PI),m,x,y,z,sx,sy,sz);
}
function box(a:Part[],m:THREE.Material,x:number,y:number,z:number,w:number,h:number,d:number,rx=0,ry=0,rz=0){
 add(a,new THREE.BoxGeometry(w,h,d),m,x,y,z,1,1,1,rx,ry,rz);
}
function cylinder(a:Part[],m:THREE.Material,x:number,y:number,z:number,rt:number,rb:number,h:number,sx=1,sz=1){
 add(a,new THREE.CylinderGeometry(rt,rb,h,14),m,x,y,z,sx,1,sz);
}
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function ring(a:Part[],m:THREE.Material,x:number,y:number,z:number,r:number,t:number,rx=0){
 add(a,new THREE.TorusGeometry(r,t,4,8),m,x,y,z,1,1,1,rx);
}
/** All temporary geometry is merged per material; no per-plate draw calls.
 * Caller owns returned geometry, not cached materials. Local socket units match G161.
 * Family IDs are visual recipes only, not authoritative item IDs.
 */
export function buildArmorPiece(family:ArmorFamily,piece:ArmorPiece,grade=0,side:-1|1=1):THREE.Group {
 const r=recipes[family], parts:Part[]=[];
 const cloth=matFor('cloth',r.fabric), leather=matFor('leather',r.leather);
 const metal=matFor('iron',r.metal), edge=matFor('leather','#443a30');
 const seam=matFor('cloth',grade>=3?'#c2b58e':'#91816a');
 const heavy=r.style==='plate'||r.style==='lamellar'||r.style==='bronze';
 const hard=r.style==='plate'||r.style==='bronze';
 switch(piece){
 case 'head':
   if(r.helmet==='cap'){
     sphere(parts,cloth,0,.145,0,.222,.145,.218,true);
     cylinder(parts,leather,0,.144,.015,.222,.25,.035,1,1.07);
     cylinder(parts,seam,0,.174,0,.223,.223,.012);
   }else{
     const conic=r.helmet==='conic';
     sphere(parts,metal,0,.155,0,.229,conic?.235:.19,.225,true);
     cylinder(parts,metal,0,.146,0,.23,.229,.038);
     if(conic) cylinder(parts,metal,0,.355,0,.015,.065,.07);
     if(r.helmet==='cheek'||r.helmet==='open'||r.helmet==='round'){
       for(const s of [-1,1]) box(parts,metal,s*.197,.067,.061,.057,.16,.102,0,s*.13,s*.12);
     }
     if(r.helmet==='open') box(parts,metal,0,.08,.222,.035,.13,.024);
     if(r.helmet==='round') box(parts,metal,0,.08,-.19,.32,.12,.045);
     for(const s of [-1,1]) sphere(parts,seam,s*.212,.155,.093,.013,.013,.013);
   }
   break;
 case 'chest':{
   // Hollow tapered shell avoids covering arms; upper rim remains open.
   const shell=new THREE.CylinderGeometry(.22,.175,.42,18,1,true);
   add(parts,shell,r.style==='mail'?metal:cloth,0,.35,0,1,1,.69);
   if(r.style==='quilt'||r.style==='cloth'){
     for(const s of [-1,1]) for(let j=0;j<5;j++){
       box(parts,seam,s*(.035+j*.035),.35,.158-.002*j,.005,.37,.006,0,0,s*.07);
     }
   }else if(r.style==='mail'){
     // Stylised interlocked rings: low-density raised surface, not separate draws.
     for(let row=0;row<9;row++) for(let col=0;col<14;col++){
       const theta=(col+(row%2)*.5)*Math.PI*2/14;
       const rad=.185+row*.0038;
       add(parts,new THREE.TorusGeometry(.026,.0055,3,6),seam,Math.sin(theta)*rad,.17+row*.044,Math.cos(theta)*rad*.72,1,1,1,0,theta,(row%2?1:-1)*.35);
     }
   }else if(r.style==='lamellar'){
     for(let row=0;row<6;row++)for(let col=0;col<12;col++){
       const theta=(col+(row%2)*.5)*Math.PI*2/12, rad=.19+row*.005;
       box(parts,metal,Math.sin(theta)*rad,.19+row*.058,Math.cos(theta)*rad*.77,.085,.074,.021,.1,theta);
     }
   }else if(hard){
     sphere(parts,metal,0,.39,.08,.222,.218,.117);
     sphere(parts,metal,0,.39,-.08,.22,.216,.11);
     box(parts,seam,0,.39,.194,.012,.31,.009);
     if(r.style==='plate')for(let j=0;j<3;j++) cylinder(parts,metal,0,.17+j*.047,0,.204+j*.006,.209+j*.006,.05,1,.76);
   }
   if(r.shoulders) for(const s of [-1,1]){
     sphere(parts,heavy?metal:cloth,s*.218,.53,0,.082,.074,.108,true);
     box(parts,leather,s*.19,.485,.086,.036,.13,.018,0,0,s*.16);
   }
   cylinder(parts,leather,0,.155,0,.19,.19,.052,1,.79);
   box(parts,metal,0,.155,.157,.051,.04,.025);
   break;
 }
 case 'legs':
   // Hip socket is shared; these are skirt/tasset pieces, not knee-fixed full trousers.
   for(const s of [-1,1]){
     if(r.style==='plate'||r.style==='lamellar'){
       for(let j=0;j<3;j++)box(parts,metal,s*.105,-.045-j*.055,.11,.11,.069,.026,-.13);
     }else{
       box(parts,cloth,s*.095,-.10,.078,.15,.24,.075,0,0,s*.05);
       box(parts,seam,s*.095,-.214,.119,.12,.012,.008);
     }
   }
   break;
 case 'hands':
   cylinder(parts,leather,0,.018,0,.061,.058,.095);
   sphere(parts,leather,0,-.075,.012,.057,.073,.042);
   sphere(parts,leather,side*.047,-.065,.025,.02,.045,.024);
   if(heavy)box(parts,metal,0,-.07,.052,.074,.076,.017);
   else box(parts,edge,0,-.106,.043,.077,.029,.017);
   break;
 case 'feet':
   cylinder(parts,leather,0,.145,0,.08,.087,.23);
   sphere(parts,leather,0,.055,.089,.081,.061,.149);
   sphere(parts,edge,0,.016,.082,.084,.022,.15);
   if(r.greaves){
     sphere(parts,metal,0,.18,.058,.078,.125,.039);
     box(parts,edge,0,.11,.088,.11,.025,.018);
   }else box(parts,seam,0,.145,.089,.055,.095,.012);
   break;
 }
 const group=new THREE.Group();group.name='armor:'+family+':'+piece;
 const buckets=new Map<THREE.Material,THREE.BufferGeometry[]>();
 for(const part of parts){const list=buckets.get(part.material)??[];list.push(part.geometry);buckets.set(part.material,list);}
 for(const [material,geometries] of buckets){
   // Three primitives are indexed and share position/normal/uv attributes.
   const geometry=mergeGeometries(geometries,false);
   if(geometry){const mesh=new THREE.Mesh(geometry,material);mesh.castShadow=true;group.add(mesh);}
   for(const g of geometries)g.dispose();
 }
 return group;
}
