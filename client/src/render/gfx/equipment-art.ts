/** Canonical equipment art, not item stats. Socket coordinates match gear-meshes.ts.
 * Group geometries by actual material; grade is cosmetic, not a new rarity roll.
 */
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {matFor,type MatKind} from './materials';
type V=[number,number,number];
type Tone=[MatKind,string];
const linen:Tone=['cloth','#b7a483'],canvas:Tone=['cloth','#526951'],blue:Tone=['cloth','#526e85'],dark:Tone=['leather','#463429'],hide:Tone=['leather','#8c5d3c'],light:Tone=['leather','#b88759'],wax:Tone=['leather','#595242'],wood:Tone=['wood','#85613d'],steel:Tone=['iron','#8c9695'],rope:Tone=['cloth','#c1a57b'];
const trim=(g:number):Tone=>g>=4?['iron','#d0aa61']:g>=3?['iron','#a7a9a0']:g>=1?['iron','#8b8873']:['leather','#9c7954'];
class Kit{
 private groups=new Map<string,{tone:Tone;parts:THREE.BufferGeometry[]}>();
 add(g:THREE.BufferGeometry,t:Tone,p:V=[0,0,0],r:V=[0,0,0],s:V=[1,1,1]){
  const f=g.index?g.toNonIndexed():g.clone();g.dispose();
  f.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p),new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)),new THREE.Vector3(...s)));
  // Preserve position/normal/uv for existing shared materials.
  const key=t.join('|'),entry=this.groups.get(key)??{tone:t,parts:[]};
  entry.parts.push(f);this.groups.set(key,entry);
 }
 box(p:V,s:V,t:Tone,r:V=[0,0,0]){this.add(new THREE.BoxGeometry(...s),t,p,r);}
 oval(p:V,s:V,t:Tone){this.add(new THREE.SphereGeometry(1,12,8),t,p,[0,0,0],s);}
 cyl(p:V,top:number,bottom:number,h:number,t:Tone,r:V=[0,0,0],s:V=[1,1,1]){this.add(new THREE.CylinderGeometry(top,bottom,h,14),t,p,r,s);}
 beam(a:V,b:V,r:number,t:Tone){
  const u=new THREE.Vector3(...a),d=new THREE.Vector3(...b).sub(u),len=d.length();if(len<1e-5)return;
  const m=u.addScaledVector(d,.5),e=new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()));
  this.cyl([m.x,m.y,m.z],r,r,len,t,[e.x,e.y,e.z]);
 }
 ring(p:V,r:number,th:number,t:Tone,rot:V=[0,0,0]){this.add(new THREE.TorusGeometry(r,th,4,12),t,p,rot);}
 panel(t:Tone,rows:readonly [number,number,number][],start=-Math.PI,end=Math.PI,offset=0){
  const n=12,pts:number[]=[],uv:number[]=[],idx:number[]=[];
  for(let j=0;j<rows.length;j++){
   const [y,rx,rz]=rows[j]!;
   for(let i=0;i<=n;i++){const a=start+(end-start)*i/n;pts.push(Math.sin(a)*rx,y,Math.cos(a)*rz+offset);uv.push(i/n,j/(rows.length-1));}
  }
  for(let j=0;j<rows.length-1;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i,b=a+n+1;idx.push(a,a+1,b,a+1,b+1,b);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();this.add(g,t);
 }
 finish(){
  const root=new THREE.Group();
  for(const {tone,parts} of this.groups.values()){
   const g=mergeGeometries(parts,false);parts.forEach(p=>p.dispose());
   if(!g)throw Error('equipment merge failed');
   g.computeBoundingSphere();const m=new THREE.Mesh(g,matFor(...tone));m.castShadow=true;root.add(m);
  }
  this.groups.clear();return root;
 }
}
export const ART_WORN_IDS=['cloth_hat','field_hat','hide_vest','canvas_coat','hide_pants','leather_gloves','work_gloves','trail_boots','waxed_boots','ranger_bag','canvas_pack'] as const;
export type ArtWornId=typeof ART_WORN_IDS[number];
export function wornArt(id:ArtWornId,grade=0){
 const b=new Kit(),metal=trim(grade);
 if(id==='cloth_hat'||id==='field_hat'){
  const field=id==='field_hat',t=field?canvas:blue,br=field?.35:.30;
  b.cyl([0,.14,.02],br,br,.024,dark,[0,0,0],[1,1,.88]);
  b.cyl([0,.205,0],.18,.20,.12,t);b.oval([0,.255,0],[.18,.09,.17],t);
  b.cyl([0,.165,0],.205,.205,.032,hide,[0,0,0],[1,1,.94]);
  b.box([.025,.165,.195],[.061,.035,.018],metal);
  if(field)b.beam([-.14,.17,.10],[-.18,.31,.055],.012,linen);
 }else if(id==='hide_vest'||id==='canvas_coat'){
  const coat=id==='canvas_coat',t=coat?canvas:hide,lo=coat?.015:.12;
  const rows:[[number,number,number],[number,number,number],[number,number,number],[number,number,number]]=[[lo,.19,.13],[.27,.205,.145],[.47,.23,.15],[.59,.19,.12]];
  b.panel(t,rows,.12,Math.PI*2-.12);
  // Distinct folded lapels, shoulder cap overlays, seam and fasteners.
  for(const s of [-1,1]){
   b.beam([s*.075,.55,.14],[s*.045,.31,.154],.023,dark);
   b.oval([s*.215,.52,0],[.094,.055,.13],coat?canvas:dark);
   b.box([s*.113,.23,.137],[.105,.10,.025],coat?dark:light);
   for(let j=0;j<4;j++)b.box([s*.172,.18+j*.08,.104],[.025,.009,.012],linen,[0,0,s*.25]);
  }
  b.panel(dark,[[.13,.207,.15],[.185,.208,.151]]);
  b.box([.01,.156,.157],[.067,.047,.018],metal);
  if(coat)for(let i=0;i<4;i++)b.oval([0,.22+i*.07,.159],[.012,.012,.006],metal);
 }else if(id==='hide_pants'){
  // Existing hip socket is static; keep length short to limit knee clipping.
  b.panel(hide,[[-.17,.205,.128],[-.035,.21,.14],[.015,.19,.133]]);
  for(const s of [-1,1]){
   b.cyl([s*.103,-.21,0],.112,.09,.28,hide,[0,0,0],[1,1,.86]);
   b.box([s*.105,-.19,.097],[.13,.16,.02],dark);
  }
  b.panel(dark,[[-.045,.211,.145],[.01,.212,.146]]);b.box([0,-.015,.153],[.06,.044,.02],metal);
 }else if(id==='leather_gloves'||id==='work_gloves'){
  const t=id==='work_gloves'?wax:hide;
  b.cyl([0,.015,0],.061,.052,.11,t);
  b.oval([0,-.066,.011],[.056,.076,.045],t);
  b.oval([.047,-.061,.025],[.022,.041,.024],t);
  b.box([0,-.07,.047],[.083,.055,.014],dark);
  b.box([0,.045,.051],[.047,.024,.019],metal);
 }else if(id==='trail_boots'||id==='waxed_boots'){
  const t=id==='waxed_boots'?wax:hide;
  b.cyl([0,.14,0],.086,.079,.24,t,[0,0,0],[1,1,.95]);
  b.oval([0,.060,.086],[.081,.061,.149],t);
  b.box([0,.014,.073],[.166,.036,.29],dark);
  b.box([0,.032,-.036],[.15,.045,.082],dark);
  b.box([0,.16,.076],[.078,.13,.026],dark);
  for(let i=0;i<4;i++)b.beam([-.029,.115+i*.026,.095],[.029,.130+i*.026,.097],.008,linen);
  b.box([.035,.235,.075],[.035,.027,.019],metal);
 }else{
  const pack=id==='canvas_pack',t=pack?canvas:hide;
  b.oval([0,.34,-.255],[.185,.235,.13],t);
  b.box([0,.485,-.31],[.32,.15,.16],t);
  b.cyl([0,.64,-.27],.064,.064,.36,blue,[0,0,Math.PI/2]);
  for(const s of [-1,1]){
   b.box([s*.116,.34,-.39],[.045,.36,.02],dark);
   b.oval([s*.202,.275,-.26],[.073,.12,.08],pack?canvas:light);
   b.beam([s*.13,.55,-.06],[s*.13,.19,.095],.026,dark);
   b.box([s*.116,.43,-.405],[.055,.041,.015],metal);
  }
  b.box([0,.24,-.386],[.19,.15,.035],pack?dark:light);
 }
 const root=b.finish();root.name='gear:'+id;return root;
}
export const WORN_ART_BUILDERS=Object.fromEntries(ART_WORN_IDS.map(id=>[id,(grade=0)=>wornArt(id,grade)])) as unknown as Record<ArtWornId,(grade?:number)=>THREE.Object3D>;

export const ART_HELD_IDS=['sling','bow','crossbow'] as const;
export type ArtHeldId=typeof ART_HELD_IDS[number];
/** Right-hand socket, same convention as shapedToolMesh; cosmetic, not physical ballistics. */
export function heldArt(id:ArtHeldId){
 const b=new Kit();
 if(id==='sling'){
  // Twin draped cords and a wide folded leather pouch; visible even when not charging.
  for(const s of [-1,1]){
   b.beam([s*.018,.025,.025],[s*.065,-.17,.025],.016,rope);
   b.beam([s*.065,-.17,.025],[s*.061,-.38,.061],.015,rope);
  }
  b.oval([0,-.40,.061],[.095,.045,.055],hide);
  b.beam([-.077,-.40,.067],[.077,-.40,.067],.012,dark);
  b.ring([.018,.045,.025],.038,.012,rope,[Math.PI/2,0,0]);
 }else if(id==='bow'){
  const pts:V[]=[[0,-.50,-.025],[0,-.35,.05],[0,-.15,.085],[0,0,.07],[0,.20,.075],[0,.40,.025],[0,.50,-.025]];
  for(let i=1;i<pts.length;i++)b.beam(pts[i-1]!,pts[i]!,.025,wood);
  b.cyl([0,0,.07],.04,.04,.135,dark);
  b.beam(pts[0]!,pts[pts.length-1]!,.008,linen);
 }else{
  b.box([0,-.04,.20],[.10,.12,.52],wood);
  b.box([0,.035,.22],[.09,.045,.48],steel);
  for(const s of [-1,1]){
   b.beam([0,.045,.34],[s*.28,.045,.29],.034,wood);
   b.beam([s*.28,.045,.29],[0,.045,.11],.009,linen);
  }
  b.box([0,-.11,.04],[.077,.16,.11],dark);
  b.box([0,.018,.34],[.13,.07,.09],steel);
 }
 const root=b.finish();root.name='tool:'+id;return root;
}
export const HELD_ART_BUILDERS=Object.fromEntries(ART_HELD_IDS.map(id=>[id,()=>heldArt(id)])) as unknown as Record<ArtHeldId,()=>THREE.Object3D>;

/** Art-only armor silhouettes. No invented catalogue IDs, gameplay protection or recipes. */
export const ARMOR_STUDIES=['padded','reinforced-hide','lamellar'] as const;
export type ArmorStudy=typeof ARMOR_STUDIES[number];
export function armorStudy(id:ArmorStudy,grade=0){
 const b=new Kit(),metal=trim(grade),t:Tone=id==='padded'?['cloth','#837354']:id==='reinforced-hide'?hide:['iron','#737e7e'];
 b.panel(dark,[[.06,.19,.13],[.26,.215,.148],[.48,.234,.15],[.59,.19,.12]]);
 if(id==='padded'){
  b.panel(t,[[.07,.199,.139],[.26,.225,.157],[.48,.244,.16],[.58,.20,.13]],.055,Math.PI*2-.055);
  for(const s of [-1,1])for(let i=0;i<4;i++){
   const x=s*(.031+i*.047);b.beam([x,.12,.145-Math.abs(x)*.12],[x,.50,.165-Math.abs(x)*.12],.008,linen);
  }
 }else{
  for(let row=0;row<5;row++)for(let col=-3;col<=3;col++){
   const x=col*.056,y=.14+row*.078,z=.167-Math.abs(x)*.19;
   const plate:Tone=id==='lamellar'?['iron',row%2?'#788383':'#8c9591']:row%2?hide:light;
   b.box([x,y,z],[.052,.086,.027],plate,[.04,col*.075,0]);
   if(id==='lamellar')b.oval([x,y+.024,z+.018],[.008,.008,.005],metal);
  }
  b.panel(t,[[.12,.213,.153],[.50,.24,.161]],Math.PI*.40,Math.PI*1.60);
 }
 for(const s of [-1,1]){
  b.oval([s*.228,.53,.0],[.11,.077,.138],id==='lamellar'?steel:t);
  b.beam([s*.078,.57,.13],[s*.046,.45,.17],.021,dark);
  if(id!=='padded')b.box([s*.18,.41,.105],[.075,.045,.027],metal);
 }
 b.panel(dark,[[.09,.212,.157],[.15,.213,.158]]);
 b.box([0,.12,.167],[.075,.048,.023],metal);
 const root=b.finish();root.name='armor-study:'+id;return root;
}
