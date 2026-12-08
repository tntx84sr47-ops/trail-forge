import * as THREE from 'three';
import {loft,ring,hexRGB,blendRGB} from './anatomy-surface.ts';
import {anatomicalMesh} from './anatomy-mesh.ts';
import {BAY,type HorseAnatomyPalette} from './horse-anatomy-model.ts';
import {hoofTrack,equineLegIK,type HorseGait} from './actor-motion-study.ts';
/** Experimental articulated equine leg for the isolated lab. No gameplay,
 * no replacement of the WORLD horse rig, no skinning across joints yet.
 * Original pivot at Y=1.12; sole extension .13 below the ankle. */
export class ArticulatedHorseLeg {
 readonly group=new THREE.Group();
 private readonly upper=new THREE.Group();
 private readonly lower=new THREE.Group();
 private readonly foot=new THREE.Group();
 private readonly index:number;
 constructor(index:number,p:HorseAnatomyPalette=BAY){
  this.index=index;
  const c=hexRGB(p.coat),deep=hexRGB(p.deep),hind=index>=2;
  const upper=loft([ring(0,-.58,0,.063,.072),ring(0,-.49,0,.075,.085),ring(.012,-.30,0,hind?.115:.092,hind?.13:.10),ring(0,-.08,0,hind?.15:.115,hind?.16:.12),ring(0,.08,0,.095,.10)],24,3,'human',c,undefined,(_v,t)=>blendRGB(c,deep,.27*(1-t)));
  const lower=loft([ring(0,-.55,0,.049,.055),ring(0,-.44,0,.047,.051),ring(0,-.20,0,.047,.05),ring(0,-.025,0,.065,.068),ring(0,.045,0,.052,.057)],20,3,'human',deep);
  const hoof=loft([ring(.025,-.13,0,.075,.083),ring(.018,-.09,0,.072,.078),ring(0,-.018,0,.047,.052),ring(0,.04,0,.047,.05)],20,3,'human',hexRGB('#24201b'));
  this.upper.add(anatomicalMesh(upper,.78,'coat'));this.lower.add(anatomicalMesh(lower,.79,'coat'));this.foot.add(anatomicalMesh(hoof,.72,'hoof'));
  this.lower.position.y=-.58;this.foot.position.y=-.55;this.lower.add(this.foot);this.upper.add(this.lower);this.group.add(this.upper);
 }
 update(phase:number,gait:HorseGait,stride:number):void{
  const q=hoofTrack(phase,this.index,gait,stride);
  const ik=equineLegIK(q.forward,.99-q.lift,.58,.55,this.index<2?-1:1);
  this.upper.rotation.z=ik.upper;this.lower.rotation.z=ik.lower;
  // Keep sole nearly horizontal at stance; swing tips the toe modestly.
  this.foot.rotation.z=-ik.upper-ik.lower+(q.stance?0:-.17*Math.min(1,q.lift/.1));
 }
}
