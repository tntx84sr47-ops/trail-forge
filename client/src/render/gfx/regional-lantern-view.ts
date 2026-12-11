import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createLantern, type LanternView } from '../../mobs/dungeon-view.ts';

type Region = 'lake' | 'forest' | 'meadow';
type XYZ = [number, number, number];
type Batch = 'body' | 'metal';
const COLORS = {
  wood: 0x76553a, endgrain: 0x9a7954, bark: 0x493c30, root: 0x63513b,
  stone: 0x8c8874, capstone: 0xb2a48a, moss: 0x69754c,
  iron: 0x353b3a, bronze: 0x77603d, copper: 0x567970,
} as const;
type Color = keyof typeof COLORS;
type Part = { geo: THREE.BufferGeometry; batch: Batch; color: Color };

function makeShell(region: Region) {
  const parts: Part[] = [];
  const put = (geo: THREE.BufferGeometry, batch: Batch, color: Color) => parts.push({geo,batch,color});
  const box = (x:number,y:number,z:number,w:number,h:number,d:number,color:Color,batch:Batch='body',yaw=0) => {
    const g = new THREE.BoxGeometry(w,h,d);
    g.rotateY(yaw); g.translate(x,y,z); put(g,batch,color);
  };
  const ring = (y:number,rTop:number,rBottom:number,h:number,color:Color,batch:Batch='body',x=0,z=0,sides=8) => {
    const g = new THREE.CylinderGeometry(rTop,rBottom,h,sides);
    g.translate(x,y,z); put(g,batch,color);
  };
  const beam = (a:XYZ,b:XYZ,rA:number,rB:number,color:Color,batch:Batch='body',sides=6) => {
    const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
    const dir = end.clone().sub(start), len = dir.length();
    const g = new THREE.CylinderGeometry(rB,rA,len,sides);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize()));
    const mid = start.add(end).multiplyScalar(.5); g.translate(mid.x,mid.y,mid.z); put(g,batch,color);
  };
  const cage = (x:number,y:number,z:number,r:number,h:number,roof:Color) => {
    ring(y-h/2-.045,r*.96,r*1.05,.09,'iron','metal',x,z);
    ring(y+h/2+.045,r*1.08,r*.94,.09,'iron','metal',x,z);
    for(let i=0;i<6;i++) {
      const a=i*Math.PI/3,dx=Math.cos(a)*r*.86,dz=Math.sin(a)*r*.86;
      beam([x+dx,y-h/2,z+dz],[x+dx,y+h/2,z+dz],.023,.023,'iron','metal',5);
    }
    ring(y+h/2+.145,.055,r*1.23,.19,roof,'metal',x,z);
    ring(y+h/2+.265,.047,.047,.06,'bronze','metal',x,z,6);
  };
  let lamp: XYZ, lampRadius:number, lampHeight:number;
  if(region==='lake') {
    // Mooring post, dovetailed timber brace and oxidised copper buoy lamp.
    ring(.075,.32,.38,.15,'stone');
    ring(.85,.126,.18,1.56,'wood','body',-.24,0,7);
    ring(.18,.19,.19,.09,'iron','metal',-.24,0);
    ring(1.39,.16,.16,.08,'iron','metal',-.24,0);
    box(.005,1.354,0,.77,.10,.22,'endgrain');
    beam([-.24,.95,0],[.21,1.30,0],.072,.055,'wood');
    beam([-.24,1.52,0],[-.24,1.81,0],.09,.055,'wood');
    for(const y of [.62,.69,.76]) ring(y,.169,.169,.032,'bronze','metal',-.24,0);
    lamp=[.28,1.70,0]; lampRadius=.195; lampHeight=.38;
    cage(...lamp,.257,.43,'copper');
  } else if(region==='forest') {
    // Split trunk with irregular roots and open hanging cavity; no leaf alpha cards.
    ring(.105,.37,.49,.21,'stone');
    for(let i=0;i<5;i++){
      const a=i*2*Math.PI/5, x=Math.cos(a),z=Math.sin(a);
      beam([x*.49,.065,z*.49],[x*.17,.48,z*.17],.12,.20,i%2?'root':'bark');
    }
    beam([-.18,.22,0],[-.28,1.20,.015],.23,.15,'bark','body',7);
    beam([-.28,1.20,.015],[-.18,2.04,.025],.15,.102,'bark','body',7);
    beam([-.18,2.04,.025],[.37,2.21,0],.102,.068,'root');
    beam([.17,.34,.08],[.42,1.06,.09],.15,.10,'root');
    beam([.42,1.06,.09],[.52,1.51,.06],.10,.05,'bark');
    beam([-.25,.94,.14],[-.53,1.29,.15],.075,.035,'root');
    beam([.28,2.18,0],[.28,2.09,0],.025,.025,'iron','metal',5);
    lamp=[.28,1.57,0]; lampRadius=.17; lampHeight=.39;
    cage(...lamp,.23,.45,'iron');
  } else {
    // Dry-stone field base, tapered shepherd post and forged lantern cage.
    ring(.075,.46,.52,.15,'stone');
    for(let i=0;i<4;i++){
      const y=.19+i*.15;
      box(0,y,0,.46-i*.035,.145,.39-i*.023,i%2?'capstone':'stone','body',i*.21);
    }
    ring(.815,.225,.255,.12,'capstone');
    // Top ends at the underside of the cage (1.47 m), not inside its glass.
    ring(1.1525,.059,.078,.635,'iron','metal');
    ring(.93,.106,.13,.12,'iron','metal');
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2;
      beam([Math.cos(a)*.15,.875,Math.sin(a)*.15],[0,1.25,0],.029,.021,'iron','metal',5);
    }
    lamp=[0,1.76,0]; lampRadius=.18; lampHeight=.34;
    cage(...lamp,.238,.40,'bronze');
  }
  const shell=new THREE.Group(); shell.name='art-'+region+'-lantern-shell';
  let triangles=0;
  try {
    for(const batch of ['body','metal'] as const){
      const geometries:THREE.BufferGeometry[]=[];
      try{
        for(const p of parts.filter(p=>p.batch===batch)){
          const g=p.geo.index?p.geo.toNonIndexed():p.geo.clone();
          geometries.push(g);
          const pos=g.attributes.position!, rgb=new Float32Array(pos.count*3), c=new THREE.Color(COLORS[p.color]);
          for(let i=0;i<pos.count;i++){
            const k=batch==='metal'?1:1+.075*Math.sin(pos.getX(i)*18+pos.getY(i)*7)*Math.cos(pos.getZ(i)*13);
            rgb.set([c.r*k,c.g*k,c.b*k],i*3);
          }
          g.setAttribute('color',new THREE.BufferAttribute(rgb,3));
        }
        const geo=mergeGeometries(geometries,false);
        if(!geo) throw new Error('regional lantern geometry merge failed: '+region);
        triangles+=geo.attributes.position!.count/3;
        const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:batch==='metal'?.46:.86,metalness:batch==='metal'?.55:.02});
        const mesh=new THREE.Mesh(geo,mat); mesh.name=batch; mesh.castShadow=false; mesh.receiveShadow=true;
        mesh.raycast=()=>undefined; shell.add(mesh);
      }finally{ for(const g of geometries)g.dispose(); }
    }
    // Reuse the original amber emissive material/quest light driver on an octagonal glass capsule.
    const glass=new THREE.CylinderGeometry(lampRadius*.91,lampRadius,lampHeight,8);
    const glassTriangles=(glass.index?.count??glass.attributes.position!.count)/3;
    if(triangles+glassTriangles>2000 || shell.children.length!==2){
      glass.dispose(); throw new Error('regional lantern art budget exceeded: '+region);
    }
    shell.userData.artTriangles=triangles+glassTriangles;
    return {shell,lamp,glass};
  }catch(err){ disposeShell(shell); throw err; }
  finally{ for(const p of parts)p.geo.dispose(); }
}
function disposeShell(shell:THREE.Group) {
  for(const child of shell.children){
    const mesh=child as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
    mesh.geometry.dispose(); mesh.material.dispose();
  }
  shell.removeFromParent();
}
/** The original quest state, emissive material, radius, and update logic remain authoritative.
 * LEAD owns the existing LANTERN_MODEL live hook. No point lights, collision, new state or sound.
 * If an art merge/budget fails, the original lantern remains intact. */
function createRegionalArtLantern(region:Region,radius=6):LanternView{
  const original=createLantern(region,radius);
  const crystal=original.group.children.find(o=>o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh));
  if(!(crystal instanceof THREE.Mesh)) return original;
  let art:ReturnType<typeof makeShell>;
  try {art=makeShell(region);}catch{return original;}
  const oldMeshes=original.group.children.filter(o=>o instanceof THREE.InstancedMesh);
  for(const mesh of oldMeshes)mesh.visible=false;
  crystal.geometry=art.glass; crystal.position.set(...art.lamp); crystal.scale.setScalar(1);
  crystal.name='regional-lantern-glass';
  original.group.add(art.shell);
  const dispose=original.dispose.bind(original);
  let disposed=false;
  original.dispose=()=>{if(disposed)return;disposed=true;disposeShell(art.shell);art.glass.dispose();dispose();crystal.removeFromParent();};
  return original;
}
export const createLakeArtLantern=(radius=6):LanternView=>createRegionalArtLantern('lake',radius);
export const createForestArtLantern=(radius=6):LanternView=>createRegionalArtLantern('forest',radius);
export const createMeadowArtLantern=(radius=6):LanternView=>createRegionalArtLantern('meadow',radius);
