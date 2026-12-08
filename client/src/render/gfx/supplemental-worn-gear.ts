import * as THREE from 'three';
import { matFor } from './materials.ts';

/** ART pilot: missing worn-gear visuals. No inventory, stats or equip rules.
 * Coordinates use existing G161 gear socket conventions. Fit on real rig before hook.
 * Geometry owned by the returned group; materials borrowed from shared matFor cache.
 */
export const SUPPLEMENTAL_GEAR_IDS = ['field_hat', 'canvas_coat', 'waxed_boots', 'work_gloves', 'canvas_pack'] as const;
type GearId = typeof SUPPLEMENTAL_GEAR_IDS[number];
const palette = {
  canvas: '#a49a75', canvasDark: '#6d7159', linen: '#c4b99a',
  leather: '#72543b', leatherDark: '#43362b', wax: '#4e3b2a', metal: '#a1a29a',
};
function block(g: THREE.Group, w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);
  mesh.position.set(x,y,z); g.add(mesh); return mesh;
}
function tube(g: THREE.Group, a: number, b: number, h: number, x: number, y: number, z: number, m: THREE.Material, n=12) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(a,b,h,n),m);
  mesh.position.set(x,y,z); g.add(mesh); return mesh;
}
function oval(g: THREE.Group, x: number, y: number, z: number, w: number, h: number, d: number, m: THREE.Material) {
  const mesh=new THREE.Mesh(new THREE.SphereGeometry(1,12,8),m);
  mesh.position.set(x,y,z); mesh.scale.set(w,h,d); g.add(mesh); return mesh;
}
/** One reusable stitch geometry per row, not one object per stitch. */
function stitches(g: THREE.Group,x:number,y:number,z:number,length:number,count:number,vertical:boolean,m:THREE.Material) {
  const geo=new THREE.BoxGeometry(vertical?.009:.016,vertical?.016:.009,.004);
  const mesh=new THREE.InstancedMesh(geo,m,count);
  const matrix=new THREE.Matrix4();
  for(let i=0;i<count;i++){
    const off=length*(count===1?0:i/(count-1)-.5);
    matrix.makeTranslation(x+(vertical?0:off),y+(vertical?off:0),z);
    mesh.setMatrixAt(i,matrix);
  }
  mesh.instanceMatrix.needsUpdate=true; g.add(mesh);
}
export function buildSupplementalGear(id: string, grade=0): THREE.Group | undefined {
  if (!(SUPPLEMENTAL_GEAR_IDS as readonly string[]).includes(id)) return undefined;
  const group=new THREE.Group(); group.name='gear:'+id;
  const c=matFor('cloth',palette.canvas), dark=matFor('cloth',palette.canvasDark);
  const linen=matFor('cloth',palette.linen);
  const leather=matFor('leather',palette.leather), edge=matFor('leather',palette.leatherDark);
  const wax=matFor('leather',palette.wax), trim=matFor('iron',grade>=3?'#b0aea1':palette.metal);
  switch(id as GearId){
    case 'field_hat': {
      const brim=tube(group,.29,.30,.024,0,.115,.02,dark,20); brim.scale.z=1.12;
      const crown=oval(group,0,.205,0,.21,.15,.205,c);
      crown.scale.x=.21;
      tube(group,.206,.21,.04,0,.142,0,edge,16);
      block(group,.047,.035,.025,.14,.142,.16,trim);
      stitches(group,0,.16,.209,.19,8,false,linen);
      break;
    }
    case 'canvas_coat': {
      // Curved shoulders and layered open jacket, compatible with existing torso socket.
      oval(group,0,.35,-.065,.207,.25,.11,dark);
      for(const side of [-1,1]){
        const panel=oval(group,side*.105,.34,.103,.103,.235,.084,c);
        panel.rotation.z=side*.03;
        const lapel=block(group,.055,.19,.025,side*.045,.47,.183,linen);
        lapel.rotation.z=-side*.29;
        oval(group,side*.205,.51,0,.078,.085,.113,dark);
        block(group,.085,.083,.025,side*.123,.265,.177,dark);
        stitches(group,side*.123,.30,.192,.06,4,false,linen);
      }
      for(let i=0;i<4;i++) block(group,.016,.016,.01,.017,.39-i*.05,.187,trim);
      block(group,.31,.045,.085,0,.18,.135,edge);
      block(group,.05,.032,.015,0,.18,.185,trim);
      break;
    }
    case 'waxed_boots': {
      tube(group,.078,.09,.215,0,.145,0,wax,14);
      oval(group,0,.055,.093,.08,.065,.151,wax);
      oval(group,0,.017,.087,.084,.022,.153,edge);
      block(group,.129,.041,.085,0,.022,-.032,edge);
      block(group,.057,.102,.018,0,.16,.087,leather);
      for(let i=0;i<3;i++){
        const lace=block(group,.055,.009,.009,0,.125+i*.028,.101,linen);
        lace.rotation.z=i%2?.24:-.24;
      }
      break;
    }
    case 'work_gloves': {
      tube(group,.061,.058,.082,0,.018,0,leather);
      oval(group,0,-.075,.01,.057,.075,.039,wax);
      oval(group,.048,-.064,.025,.02,.045,.024,leather);
      block(group,.079,.044,.022,0,-.11,.039,edge);
      block(group,.065,.022,.019,0,.052,.053,edge);
      stitches(group,0,-.1,.053,.057,4,false,linen);
      break;
    }
    case 'canvas_pack': {
      oval(group,0,.35,-.268,.174,.228,.13,c);
      oval(group,0,.52,-.3,.178,.08,.131,dark);
      block(group,.28,.05,.026,0,.21,-.379,edge);
      for(const side of [-1,1]){
        block(group,.035,.32,.025,side*.116,.36,-.385,leather);
        block(group,.04,.033,.012,side*.116,.31,-.402,trim);
        oval(group,side*.178,.31,-.271,.058,.101,.066,dark);
        block(group,.037,.34,.026,side*.122,.36,-.075,edge);
        stitches(group,side*.116,.36,-.401,.16,7,true,linen);
      }
      const roll=tube(group,.063,.063,.31,0,.63,-.275,dark,12);roll.rotation.z=Math.PI/2;
      for(const side of [-1,1]){const strap=tube(group,.068,.068,.025,side*.10,.63,-.275,edge,12);strap.rotation.z=Math.PI/2;}
      break;
    }
  }
  group.traverse(o=>{ if(o instanceof THREE.Mesh) o.castShadow=true; });
  return group;
}
