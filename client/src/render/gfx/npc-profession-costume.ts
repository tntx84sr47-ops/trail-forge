import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { NpcWardrobe } from './npc-art-recipes.ts';
import { costumeDrape, costumeShade } from './npc-costume-surface';

/** Costume is cosmetic base clothing, not inventory. Suppressed when real chest
 * equipment is worn. No invented carried tools, bags or combat items. */
type Recipe={kind:'shawl'|'apron'|'vest'|'sash'|'collar'|'tunic';main:string;edge:string;thread:string;patch:boolean;pin:boolean};
const W:Record<NpcWardrobe,Recipe>={
 lake_elder:{kind:'shawl',main:'#607783',edge:'#485b60',thread:'#b1a58a',patch:false,pin:true},
 wood_elder:{kind:'vest',main:'#5e654d',edge:'#493b2c',thread:'#ae9470',patch:true,pin:false},
 horse_elder:{kind:'vest',main:'#8b744e',edge:'#634731',thread:'#c1a578',patch:true,pin:true},
 mine_elder:{kind:'apron',main:'#625247',edge:'#42392f',thread:'#8c7760',patch:true,pin:false},
 coast_elder:{kind:'collar',main:'#536f80',edge:'#3c535a',thread:'#b6b5a1',patch:false,pin:true},
 keeper:{kind:'tunic',main:'#8e91ac',edge:'#6e728b',thread:'#c2bfca',patch:false,pin:false},
 captain:{kind:'sash',main:'#855349',edge:'#51382f',thread:'#bda079',patch:true,pin:true},
 fisher:{kind:'vest',main:'#6d7773',edge:'#4a5148',thread:'#a9a78d',patch:true,pin:false},
 woodcutter:{kind:'vest',main:'#895a43',edge:'#594334',thread:'#bd9b73',patch:true,pin:false},
 farmer:{kind:'apron',main:'#a39061',edge:'#71613e',thread:'#c8bd93',patch:true,pin:false},
 horsekeeper:{kind:'sash',main:'#806141',edge:'#58412e',thread:'#bca77a',patch:true,pin:false},
 miner:{kind:'apron',main:'#615a50',edge:'#443c34',thread:'#81715d',patch:true,pin:false},
 sailor:{kind:'collar',main:'#607785',edge:'#425a66',thread:'#c0b4a1',patch:true,pin:false},
 merchant:{kind:'shawl',main:'#965b50',edge:'#673e35',thread:'#c8ac79',patch:false,pin:true},
 market:{kind:'sash',main:'#9d8554',edge:'#695236',thread:'#ccb68a',patch:false,pin:true},
 smith:{kind:'apron',main:'#614634',edge:'#3d3027',thread:'#a68b64',patch:true,pin:false},
 herbalist:{kind:'tunic',main:'#71845a',edge:'#4e6546',thread:'#b2b88c',patch:true,pin:false},
 child:{kind:'tunic',main:'#a99767',edge:'#766d4b',thread:'#c9be96',patch:true,pin:false},
};
const TAG='npc-costume-base';
type Piece={geo:THREE.BufferGeometry;color:string};
function makeCostume(style:NpcWardrobe,width:number):THREE.Mesh|undefined {
 const r=W[style], pieces:Piece[]=[];
 const w=THREE.MathUtils.clamp(width,.75,1.3);
 const panel=(x:number,y:number,z:number,sx:number,sy:number,sz:number,c:string,rot=0)=>{
   // Subdivide the broad cloth, not tiny trim, to give the same silhouette more readable curvature.
   const broad=sx>=.10&&sy>=.10;
   const g=new THREE.BoxGeometry(sx*w,sy,sz,broad?3:1,broad?4:1,1);g.rotateZ(rot);g.translate(x*w,y,z*w);
   const p=g.attributes.position;
   for(let i=0;i<p.count;i++)p.setZ(i,costumeDrape(p.getX(i)/w,p.getZ(i)/w)*w);
   p.needsUpdate=true;g.computeVertexNormals();pieces.push({geo:g,color:c});
 };
 const arc=(y:number,rx:number,rz:number,h:number,c:string)=>{
   const g=new THREE.CylinderGeometry(rx*w,rx*w,h,16,1,true);g.scale(1,1,rz);g.translate(0,y,0);pieces.push({geo:g,color:c});
 };
 // Local torso at hip pivot: shoulder y=.5, chest z~.17.
 switch(r.kind){
 case 'shawl':
   for(const s of [-1,1]){
     panel(s*.113,.445,.178,.16,.19,.023,r.main,-s*.38);
     panel(s*.132,.382,.192,.025,.17,.01,r.thread,-s*.38);
   }
   panel(0,.39,-.175,.29,.20,.024,r.main);
   panel(0,.29,-.19,.29,.022,.013,r.edge);
   break;
 case 'apron':
   panel(0,.31,.189,.25,.43,.025,r.main);
   for(const s of [-1,1]){
     panel(s*.083,.516,.154,.033,.16,.025,r.edge,-s*.16);
     panel(s*.119,.31,.207,.012,.40,.01,r.edge);
   }
   panel(0,.127,.21,.25,.024,.013,r.edge);
   panel(0,.245,.214,.15,.094,.019,r.edge);
   break;
 case 'vest':
   for(const s of [-1,1]){
     panel(s*.112,.33,.173,.14,.37,.025,r.main,-s*.03);
     panel(s*.045,.33,.192,.016,.36,.009,r.edge);
     panel(s*.119,.228,.192,.086,.073,.021,r.edge);
   }
   panel(0,.32,-.166,.32,.37,.02,r.main);
   break;
 case 'sash':
   panel(.035,.29,.187,.055,.42,.025,r.main,.55);
   panel(0,.15,.175,.31,.058,.023,r.edge);
   panel(.09,.13,.19,.055,.13,.021,r.main,-.16);
   break;
 case 'collar':
   for(const s of [-1,1]){
     panel(s*.103,.49,.17,.13,.13,.022,r.main,s*.36);
     panel(s*.10,.44,.19,.12,.014,.011,r.thread,s*.36);
   }
   panel(0,.47,-.17,.29,.13,.02,r.main);
   break;
 case 'tunic':
   arc(.13,.19,.80,.045,r.edge);
   panel(0,.36,.174,.027,.31,.015,r.edge);
   panel(0,.515,.15,.18,.032,.019,r.main);
   for(const s of [-1,1])panel(s*.085,.49,.166,.025,.08,.011,r.thread,s*.34);
   break;
 }
 if(r.patch){
   panel(-.095,.206,.225,.07,.064,.008,r.thread,-.13);
   for(let i=0;i<4;i++)panel(-.12+i*.016,.232,.231,.008,.012,.006,r.edge);
 }
 if(r.pin){
   const g=new THREE.CylinderGeometry(.021,.021,.012,12);g.rotateX(Math.PI/2);g.translate(.07*w,.414,.216*w);
   pieces.push({geo:g,color:'#b9a16c'});
 }
 // One vertex-coloured draw per costume; all geometry and its material are owned
 // by the NPC, never the shared matFor cache or another spirit/ordinary rig.
 const geos=pieces.map(({geo,color})=>{
   const g=geo.index?geo.toNonIndexed():geo; if(g!==geo)geo.dispose();
   const c=new THREE.Color(color),n=g.attributes.position.count,arr=new Float32Array(n*3);
   const p=g.attributes.position;
   for(let i=0;i<n;i++){
     const shade=costumeShade(p.getX(i)/w,p.getY(i),p.getZ(i)/w,r.patch);
     arr[i*3]=Math.min(1,c.r*shade);arr[i*3+1]=Math.min(1,c.g*shade);arr[i*3+2]=Math.min(1,c.b*shade);
   }
   g.setAttribute('color',new THREE.BufferAttribute(arr,3));return g;
 });
 const merged=mergeGeometries(geos,false);
 for(const g of geos)g.dispose();
 if(!merged)return undefined;
 merged.computeBoundingSphere();
 const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.86,metalness:0,side:THREE.DoubleSide});
 const mesh=new THREE.Mesh(merged,material);mesh.name=TAG;mesh.castShadow=false;
 return mesh;
}
export function attachNpcCostume(root:THREE.Object3D,style:NpcWardrobe,width=1):THREE.Mesh|undefined{
 const torso=root.getObjectByName('gear-vest')?.parent;if(!torso)return undefined;
 const old=torso.children.find(o=>o.name===TAG);
 if(old instanceof THREE.Mesh){old.removeFromParent();old.geometry.dispose();if(!Array.isArray(old.material))old.material.dispose();}
 const mesh=makeCostume(style,width);if(mesh)torso.add(mesh);return mesh;
}
/** Real equipment wins. Call only when equipment snapshot changes. */
export function setNpcChestEquipment(root:THREE.Object3D,hasChestItem:boolean):void{
 const costume=root.getObjectByName(TAG);if(costume)costume.visible=!hasChestItem;
}
