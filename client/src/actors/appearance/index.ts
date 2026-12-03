import * as THREE from 'three';
import { PALETTES, sanitizeAppearance, type Appearance } from '@shared/appearance.ts';

/** Construction-time anchors on the existing procedural rig. Never mutate a baked character:
 *  rebuild it with the new profile; this keeps geometry batching and animation pivots intact. */
type Anchors = {
  head: THREE.Group; hair: THREE.Group; torso: THREE.Group; leftElbow: THREE.Group;
  shoulders: THREE.Group[]; knees: THREE.Group[]; feet: THREE.Group[];
  skull: THREE.Mesh; jaw: THREE.Mesh; nose: THREE.Mesh; eyes: THREE.Mesh[];
  brows: THREE.Mesh[]; skin: string; hairColor: string; top: string; bottom: string; shoe: string;
};
const pending = new WeakMap<THREE.Object3D, Anchors>();
export function registerAppearanceAnchors(root: THREE.Object3D, a: Anchors): void { pending.set(root,a); }
type Piece = { g: THREE.BufferGeometry; p: [number,number,number]; r?: [number,number,number]; s?: [number,number,number]; c: string };
const ell=(c:string,p:Piece['p'],s:NonNullable<Piece['s']>):Piece=>({g:new THREE.SphereGeometry(1,8,5),p,s,c});
const box=(c:string,p:Piece['p'],s:NonNullable<Piece['s']>):Piece=>({g:new THREE.BoxGeometry(...s),p,c});
const tube=(c:string,p:Piece['p'],r1:number,r2:number,h:number):Piece=>({g:new THREE.CylinderGeometry(r1,r2,h,8,1),p,c});
function add(target:THREE.Group,pieces:Piece[]):void {
  for(const p of pieces){
    const mesh=new THREE.Mesh(p.g,new THREE.MeshStandardMaterial({color:p.c,roughness:.8,metalness:0}));
    mesh.position.set(...p.p);
    if(p.r)mesh.rotation.set(...p.r);
    if(p.s)mesh.scale.set(...p.s);
    target.add(mesh);
  }
}
function clear(g:THREE.Group):void {
  const seen=new Set<THREE.BufferGeometry>();
  g.traverse(o=>{const m=o as THREE.Mesh;if(m.isMesh&&!seen.has(m.geometry)){seen.add(m.geometry);m.geometry.dispose();}});
  // Existing hair material is shared with brows/beard: never dispose it here.
  g.clear();
}
const face=[[1.06,.98,1],[.92,1.12,1],[1.08,.97,.98],[.95,1.04,1],[1.02,1.01,.98],[.94,1.06,1.04]];
/** Applies the wire look once before bakeStatic. Returns false for already baked or unsupported rigs.
 *  Deliberately no additional animated pivots or persistent materials: pieces join existing batches. */
export function applyAppearance(root:THREE.Object3D, look:Appearance):boolean {
  const a=pending.get(root);if(!a)return false;
  pending.delete(root);
  const v=sanitizeAppearance(look);
  const accent=PALETTES.accent[v.accent]!;
  const hair=PALETTES.hairColor[v.hairColor]!;
  const f=face[v.face]!;
  a.skull.scale.multiply(new THREE.Vector3(f[0]!,f[1]!,f[2]!));
  a.jaw.scale.x*= [1.12,.90,1.04,.94,.84,.99][v.face]!;
  a.jaw.scale.y*= [1,.99,.87,.98,.95,1.08][v.face]!;
  a.nose.scale.set([1.12,.9,1.12,.93,.84,1.03][v.face]!,[.92,1.18,.85,1,.92,1.13][v.face]!,[1.1,1.06,.85,.93,.85,1.14][v.face]!);
  const spread=[1.04,.91,1.11,.98,1.09,.94][v.face]!;
  for(const e of a.eyes){e.position.x*=spread;e.position.z*=f[2]!;e.scale.set(1,.86,1);(e.material as THREE.MeshStandardMaterial).color.set(PALETTES.eyes[v.eyes]!);}
  for(const b of a.brows)b.position.x*=spread;
  if(v.freckles){
    const c=new THREE.Color(a.skin).lerp(new THREE.Color('#70442d'),.45).getHexString();
    const pieces:Piece[]=[];
    for(const sign of [-1,1])for(let i=0;i<4;i++){
      const x=sign*(.046+i*.014), y=-.025+(i%2)*.012;
      const z=.165*Math.sqrt(Math.max(0,1-(x/.165)**2-(y/.18)**2))+.002;
      pieces.push({g:new THREE.CircleGeometry(.0035,5),p:[x,y,z],c:'#'+c});
    }
    add(a.head,pieces);
  }
  // Styles 0–4 are legacy; 5–9 are distinct silhouettes, not modulo aliases.
  if(v.hairStyle>=5){
    clear(a.hair);
    const base=ell(hair,[0,.065,-.018],[.169,.14,.169]);
    const styles:(()=>Piece[])[]=[
      ()=>[ell(hair,[-.10,.145,.04],[.08,.075,.09]),ell(hair,[.055,.16,.05],[.10,.075,.08]),ell(hair,[.08,.11,-.09],[.09,.095,.08])],
      ()=>[ell(hair,[0,.11,.02],[.15,.10,.15]),ell(hair,[0,-.10,-.17],[.058,.19,.07])],
      ()=>[ell(hair,[0,.115,.035],[.14,.09,.14]),ell(hair,[-.085,-.07,-.16],[.048,.11,.05]),ell(hair,[-.085,-.20,-.16],[.043,.09,.043])],
      ()=>[ell(hair,[-.055,.14,.055],[.135,.07,.11]),ell(hair,[.105,.075,-.04],[.065,.10,.11])],
      ()=>[ell(hair,[0,.20,.015],[.065,.115,.075]),ell(hair,[.035,.12,.095],[.09,.055,.07])]
    ];
    add(a.hair,[base,...styles[v.hairStyle-5]!()]);
  }
  const hats:(()=>Piece[])[]=[
    ()=>[],
    ()=>[ell(accent,[0,.18,-.006],[.19,.09,.19]),ell(accent,[0,.115,.15],[.15,.023,.13])],
    ()=>[ell(accent,[0,.18,0],[.19,.13,.19]),tube(accent,[0,.117,0],.181,.183,.035)],
    ()=>[tube('#a78a54',[0,.13,0],.25,.27,.024),tube('#bba06b',[0,.19,0],.13,.16,.12),tube(accent,[0,.15,0],.165,.165,.027)],
    ()=>[tube(accent,[0,.064,0],.166,.17,.055),ell(accent,[.11,.045,-.12],[.045,.025,.06])],
    ()=>[tube('#665842',[0,.132,0],.24,.25,.026),ell('#75674b',[0,.19,0],[.165,.105,.15]),tube(accent,[0,.145,0],.17,.17,.018)]
  ];
  add(a.head,hats[v.hat]!());
  // Backpacks are on torso, not root, so the pack follows posture. No clipping straps across neck.
  if(v.backpack){
    const w=v.backpack===1?.125:v.backpack===2?.17:.12;
    const h=v.backpack===2?.205:.145;
    const x=v.backpack===3?.13:0;
    add(a.torso,[ell('#65503c',[x,.36,-.235],[w,h,.105]),box(accent,[x,.46,-.32],[w*1.5,.052,.03]),box('#332a22',[x,.28,-.33],[.045,.055,.025]),box('#51443a',[-.12,.36,.154],[.035,.32,.026]),box('#51443a',[.12,.36,.154],[.035,.32,.026])]);
  }
  // Distinct clothing recipes retain the original three sleeve/base cuts.
  const seam=new THREE.Color(a.top).lerp(new THREE.Color('#1e201b'),.22);
  const tc='#'+seam.getHexString();
  if(v.top===0||v.top===3||v.top===6)add(a.torso,[box(tc,[0,.49,.16],[.20,.025,.024]),box(accent,[.08,.39,.17],[.047,.052,.018])]);
  else if(v.top===1||v.top===4||v.top===7)add(a.torso,[box(tc,[0,.34,.17],[.027,.36,.024]),box(tc,[-.11,.41,.16],[.09,.09,.024]),box(accent,[.11,.41,.16],[.09,.055,.025])]);
  else add(a.torso,[box(tc,[-.12,.32,.165],[.08,.10,.03]),box(tc,[.12,.32,.165],[.08,.10,.03]),box(accent,[0,.23,.17],[.055,.035,.025])]);
  if(v.top>=3)add(a.torso,[box(accent,[0,.12,.16],[.20,.035,.025])]);
  if(v.top>=6)for(const sp of a.shoulders)add(sp,[box(tc,[0,-.075,.06],[.105,.07,.028])]);
  if(v.pants>=3)for(const k of a.knees)add(k,[box('#'+new THREE.Color(a.bottom).lerp(new THREE.Color('#22241f'),.25).getHexString(),[0,-.05,.07],[.105,.11,.026])]);
  if(v.shoes===1||v.shoes===2)for(const foot of a.feet)add(foot,[box(accent,[0,.083,.135],[.075,.017,.025]),box(accent,[0,.083,.10],[.075,.017,.025])]);
  // Story canon: plaster is on the forearm, never on the leg. Quest controls removal.
  if(v.cast&&v.body===1)add(a.leftElbow,[tube('#ece7d9',[0,-.145,0],.062,.060,.21),tube('#9a8265',[0,-.045,0],.064,.064,.018),tube('#9a8265',[0,-.245,0],.062,.062,.018),box('#42678e',[0,-.14,.064],[.038,.018,.004])]);
  return true;
}
