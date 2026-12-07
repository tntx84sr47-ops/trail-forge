import * as THREE from 'three';

/** Small deterministic, vertex-coloured plant meshes. One material and one instanced
 * draw per plant group; no textures, additional meshes or random state at runtime.
 * Local origin matches the legacy terrain placement offsets.
 */
class PlantMesh {
  private p: number[] = [];
  private c: number[] = [];
  private tint = new THREE.Color();
  tri(a: THREE.Vector3,b: THREE.Vector3,c: THREE.Vector3,color: number): void {
    this.tint.setHex(color);
    for (const v of [a,b,c]) {
      this.p.push(v.x,v.y,v.z);
      this.c.push(this.tint.r,this.tint.g,this.tint.b);
    }
  }
  leaf(base: THREE.Vector3,tip: THREE.Vector3,width: number,color: number): void {
    const d=tip.clone().sub(base);
    const side=new THREE.Vector3(-d.z,0,d.x);
    if(side.lengthSq()<1e-8) side.set(1,0,0);
    side.normalize().multiplyScalar(width);
    const mid=base.clone().lerp(tip,.45);
    const ridge=mid.clone().add(new THREE.Vector3(0,width*.25,0));
    const left=mid.clone().add(side),right=mid.clone().sub(side);
    this.tri(base,left,ridge,color);this.tri(left,tip,ridge,color);
    this.tri(tip,right,ridge,color);this.tri(right,base,ridge,color);
  }
  geometry(): THREE.BufferGeometry {
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));
    g.computeVertexNormals();g.computeBoundingSphere();
    return g;
  }
}
const V=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);
const GOLDEN=2.399963229728653;

/** 88 triangles: irregular radial clusters, dark interior and brighter new growth. */
export function shrubGeometry(variant: 0 | 1 | 2 = 0): THREE.BufferGeometry {
  const m=new PlantMesh();
  for(let i=0;i<22;i++){
    const a=i*GOLDEN+variant*.73,r=(.16+.25*((i*7%23)/22))*[1,1.18,.82][variant]!;
    const y=-.20+.39*((i*13%23)/22)*[1,.76,1.35][variant]!;
    const b=V(Math.cos(a)*r*.27,y-.10,Math.sin(a)*r*.27);
    const tip=V(Math.cos(a)*r,y+.20+(.07*Math.sin(i)),Math.sin(a)*r);
    const palette = [[0x527442,0x64884c,0x8ca25b,0x405f37],[0x6b7844,0x88944b,0xa5a961,0x53643a],[0x375e42,0x487a53,0x699360,0x294936]][variant]!;
    m.leaf(b,tip,.095+.035*(i%3),palette[i%4]!);
  }
  return m.geometry();
}

/** 192 triangles: six arching fronds, each with paired tapered leaflets.
 * Stem origin is -.2 because legacy terrain placement adds .2 m.
 */
export function fernGeometry(): THREE.BufferGeometry {
  const m=new PlantMesh();
  for(let i=0;i<6;i++){
    const a=i*GOLDEN,dx=Math.cos(a),dz=Math.sin(a),len=.42+.14*(i%3);
    const point=(t:number)=>V(dx*len*t,-.20+.49*Math.sin(t*Math.PI*.79),dz*len*t);
    for(let j=0;j<4;j++){
      const t=.17+j*.19,b=point(t),f=point(Math.min(1,t+.19));
      const w=.16*(1-t*.68);
      for(const sign of [-1,1]){
        const tip=f.clone().add(V(-dz*w*sign,-.018,dx*w*sign));
        m.leaf(b,tip,.037*(1-t*.45),j%2?0x799d50:0x527c39);
      }
    }
  }
  return m.geometry();
}
