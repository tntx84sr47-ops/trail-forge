import * as THREE from 'three';
import { puddleSite,puddleWater,type HeightProbe } from './puddle-model.ts';
import { fx } from './fx.ts';

const LIMIT=48;
export class PuddleView {
  readonly mesh:THREE.InstancedMesh;
  private water=0;
  private scan=0;
  private cx=Infinity;
  private cz=Infinity;
  private readonly dummy=new THREE.Object3D();
  private readonly mat=new THREE.MeshPhysicalMaterial({color:0x8198a3,metalness:.15,roughness:.16,transparent:true,opacity:0,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  constructor(){
    const geo=new THREE.CircleGeometry(1,20);geo.rotateX(-Math.PI/2);
    this.mesh=new THREE.InstancedMesh(geo,this.mat,LIMIT);
    this.mesh.count=0;this.mesh.visible=false;this.mesh.frustumCulled=false;
  }
  update(dt:number,x:number,z:number,height:HeightProbe,waterLevel:number,enabled:boolean,blocked:(x:number,z:number)=>boolean,history?:(x:number,z:number)=>number){
    this.water=puddleWater(this.water,fx.rain.value,fx.day.value,dt);
    this.mesh.visible=enabled&&(!!history||this.water>.035);
    if(!this.mesh.visible)return;
    this.mat.opacity=history?.58:Math.min(.58,this.water*.65);
    this.scan+=Math.max(0,dt);
    const cx=Math.floor(x/4),cz=Math.floor(z/4);
    if(this.scan<2&&cx===this.cx&&cz===this.cz)return;
    this.scan=0;this.cx=cx;this.cz=cz;
    const d=this.dummy;
    let n=0;
    for(let r=0;r<=6&&n<LIMIT;r++)for(let dz=-r;dz<=r&&n<LIMIT;dz++)for(let dx=-r;dx<=r&&n<LIMIT;dx++){
      if(Math.max(Math.abs(dx),Math.abs(dz))!==r)continue;
      const px=(cx+dx)*4+2,pz=(cz+dz)*4+2;
      if(blocked(px,pz))continue;
      const p=puddleSite(px,pz,height,waterLevel);
      if(!p)continue;
      const water=history?history(px,pz):this.water;
      if(water<.035)continue;
      d.position.set(p.x,p.y,p.z);d.rotation.set(0,0,0);
      const radius=p.radius*(history?Math.sqrt(water):1);
      d.scale.set(radius,1,radius);d.updateMatrix();
      this.mesh.setMatrixAt(n++,d.matrix);
    }
    this.mesh.count=n;this.mesh.instanceMatrix.needsUpdate=true;
  }
  dispose(){this.mesh.geometry.dispose();this.mat.dispose();}
}
