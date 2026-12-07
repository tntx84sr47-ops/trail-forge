import * as THREE from 'three';
import type { RegionalFront } from '@shared/regional-weather.ts';
import {assetUrl} from '../ui/art';
import {loadTexture} from '../assets/loader';

const MAX=16;
/** World anchored cloud banks, only in opt-in regional weather mode.
 * Billboards are batched; texture loading does not block world startup.
 */
export class FrontClouds {
  readonly mesh:THREE.InstancedMesh;
  private readonly mat=new THREE.MeshBasicMaterial({color:0x777e92,transparent:true,opacity:.65,depthWrite:false,side:THREE.DoubleSide});
  private readonly dummy=new THREE.Object3D();
  private ready=false;
  private readonly tint=new THREE.Color();
  constructor(){
    this.mesh=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),this.mat,MAX);
    this.mesh.count=0;this.mesh.visible=false;this.mesh.frustumCulled=false;
    void loadTexture(assetUrl('sky/cloud_01.png'),{priority:'far'}).then(tex=>{
      this.mat.map=tex;this.mat.needsUpdate=true;this.ready=true;
    }).catch(()=>{});
  }
  update(fronts:readonly RegionalFront[],cam:THREE.Vector3,enabled:boolean){
    this.mesh.visible=enabled&&this.ready&&fronts.length>0;
    if(!this.mesh.visible)return;
    let n=0;
    const d=this.dummy;
    for(const f of fronts){
      if(f.strength<.025)continue;
      for(let i=0;i<8&&n<MAX;i++){
        const a=i*2.39996323,r=f.radius*(.15+.55*Math.sqrt(i/8));
        const x=f.x+Math.cos(a)*r,z=f.z+Math.sin(a)*r;
        const dist=Math.hypot(x-cam.x,z-cam.z);
        if(dist<50||dist>1100)continue;
        // Fixed world altitude: climbing a ridge does not drag the front upward.
        const h=310+15*Math.sin(i*2.3);
        d.position.set(x,h,z);d.lookAt(cam.x,h-12,cam.z);
        const scale=Math.sqrt(f.strength);
        d.scale.set(f.radius*.92*scale,f.radius*.32*scale,1);d.updateMatrix();
        this.mesh.setMatrixAt(n++,d.matrix);
        this.mesh.setColorAt(n-1,this.tint.set(f.kind==='storm'?0x596174:0xa3adbd).multiplyScalar(.7+.3*f.strength));
      }
    }
    this.mesh.count=n;this.mesh.instanceMatrix.needsUpdate=true;
    if(this.mesh.instanceColor)this.mesh.instanceColor.needsUpdate=true;
  }
  dispose(){this.mesh.geometry.dispose();this.mat.dispose();}
}
