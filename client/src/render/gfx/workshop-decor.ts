import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { WORKSHOP_SPEC, type WorkshopId, type WorkshopMode, type WorkshopDetail } from './workshop-art-spec.ts';

type Part={geo:THREE.BufferGeometry;color:string};
const wood='#816343',edge='#594633',iron='#777d77',linen='#b9ad8c',clay='#92735b',hide='#906c49';
/** Local coordinates match BuildView playerMesh (origin at box centre).
 * Decoration only, no new occupied volume or collision, no tools added to inventory.
 * Every static piece is baked into ONE owned vertex-colour mesh. */
export function buildWorkshopDecor(id:WorkshopId,mode:WorkshopMode,detail:Exclude<WorkshopDetail,'off'>):THREE.Group{
 const spec=WORKSHOP_SPEC[id], [w,h,d]=spec.size, tier=spec.tier, a:Part[]=[];
 const near=detail==='near', top=h*.5;
 const box=(x:number,y:number,z:number,sx:number,sy:number,sz:number,color:string,rz=0)=>{
   const geo=new THREE.BoxGeometry(sx,sy,sz);geo.rotateZ(rz);geo.translate(x,y,z);a.push({geo,color});
 };
 const cyl=(x:number,y:number,z:number,r1:number,r2:number,height:number,color:string,rx=0,rz=0)=>{
   const geo=new THREE.CylinderGeometry(r1,r2,height,10);geo.rotateX(rx);geo.rotateZ(rz);geo.translate(x,y,z);a.push({geo,color});
 };
 const oval=(x:number,y:number,z:number,sx:number,sy:number,sz:number,color:string)=>{
   const geo=new THREE.SphereGeometry(1,10,6);geo.scale(sx,sy,sz);geo.translate(x,y,z);a.push({geo,color});
 };
 if(id==='furnace'){
   // Decorative stone facing and dark recess plate sit flush to the existing mouth.
   for(let i=0;i<7;i++){
     const t=Math.PI*i/6, x=Math.cos(t)*.24, y=-h*.13+Math.sin(t)*.17;
     box(x,y,d*.485,.095,.075,.035,i%2?'#8c8170':'#9d927e',t-Math.PI/2);
   }
   box(0,-h*.13,d*.489,.35,.13,.012,'#352c25');
   if(near){for(let i=0;i<3;i++)box(-.20+i*.17,h*.405,d*.22,.10,.045,.12,edge); }
 }else if(id==='campfire'){
   // Low stones and suspended cooking vessel silhouette remain within base footprint.
   for(let i=0;i<6;i++){
     const t=i*Math.PI/3;oval(Math.cos(t)*.35,-.03,Math.sin(t)*.35,.10,.065,.085,i%2?'#8d8577':'#77746b');
   }
   cyl(0,.15,0,.145,.105,.13,iron);cyl(0,.225,0,.155,.155,.025,'#4b5049');
   cyl(0,.24,0,.035,.035,.025,wood);
 }else{
   // Tier I rough planks; II braced shelf; III drawers and fittings. Keep centre work area open.
   for(const s of [-1,1]){
     box(s*w*.37,-h*.19,0,.065,.07,d*.65,edge);
     box(s*w*.37,h*.22,d*.39,.085,.07,.025,iron);
   }
   if(tier>=2){
     box(0,-h*.25,0,w*.72,.05,d*.66,wood);
     box(0,h*.15,-d*.36,w*.78,.07,.045,edge);
   }
   if(tier===3){
     for(const s of [-1,1]){
       box(s*w*.25,h*.17,d*.28,w*.35,.18,.18,wood);
       box(s*w*.25,h*.17,d*.38,.09,.025,.025,iron);
     }
   }
   const y=top+.035;
   // Mode-specific tabletop equipment stays at the sides/back, never the central workpiece.
   switch(mode){
    case 'carpentry':
     for(let i=0;i<(near?3:2);i++)box(-w*.31,y+i*.027,-d*.14,.27,.026,.15, i===1?'#ae9167':wood);
     box(w*.29,y,-d*.20,.19,.075,.16,edge);
     box(w*.29,y+.047,-d*.20,.20,.018,.17,iron);
     if(near)for(let i=0;i<4;i++)box(-w*.20+i*.035,y-.014,d*.25,.022,.011,.045,linen,.12*i);
     break;
    case 'textile':
     for(let i=0;i<3;i++)cyl(-w*.31,y+i*.048,-d*.14,.035,.035,.23,i===1?'#71826c':linen,Math.PI/2);
     box(w*.28,y,-d*.20,.23,.04,.18,'#a69076');
     if(near){box(w*.28,y+.024,-d*.20,.19,.008,.15,'#75816d');cyl(w*.37,y+.04,d*.18,.029,.029,.065,wood);}
     break;
    case 'leather':
     box(-w*.27,y,-d*.12,.30,.025,.25,hide);
     box(-w*.27,y+.025,-d*.12,.25,.014,.20,'#ac845b',.05);
     cyl(w*.29,y+.035,-d*.20,.04,.05,.09,clay);
     if(near){box(w*.29,y,d*.16,.19,.018,.07,edge);box(w*.28,y+.016,d*.16,.11,.018,.025,iron);}
     break;
    default:
     box(-w*.30,y,-d*.17,.20,.045,.15,wood);
     cyl(w*.29,y+.025,-d*.19,.047,.047,.09,clay);
     if(near){box(w*.27,y,d*.17,.16,.025,.10,edge);box(-w*.28,y+.026,-d*.17,.12,.008,.09,linen);}
     break;
   }
 }
 const geos=a.map(p=>{
   const geo=p.geo.index?p.geo.toNonIndexed():p.geo;if(geo!==p.geo)p.geo.dispose();
   const color=new THREE.Color(p.color),n=geo.attributes.position.count,arr=new Float32Array(n*3);
   for(let i=0;i<n;i++){arr[i*3]=color.r;arr[i*3+1]=color.g;arr[i*3+2]=color.b;}
   geo.setAttribute('color',new THREE.BufferAttribute(arr,3));return geo;
 });
 const merged=mergeGeometries(geos,false);for(const geo of geos)geo.dispose();
 const group=new THREE.Group();group.name='workshop-art:'+id+':'+mode+':'+detail;
 if(merged){
   const mesh=new THREE.Mesh(merged,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.88,metalness:.03}));
   mesh.castShadow=false;mesh.receiveShadow=true;mesh.raycast=()=>{};group.add(mesh);
 }
 return group;
}
export function disposeWorkshopDecor(root:THREE.Object3D):void{
 root.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();}});
 root.removeFromParent();
}
