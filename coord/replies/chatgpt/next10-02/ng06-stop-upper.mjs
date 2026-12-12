// Offline compensation for an already applied lateral pelvis offset. After FK/IK.
export class StopUpperReview {
  constructor(T){this.v=new T.Vector3();this.axis=new T.Vector3(0,0,1);this.old=new T.Quaternion();this.turn=new T.Quaternion();this.undo=new T.Quaternion();this.partial=new T.Quaternion();this.identity=new T.Quaternion();}
  apply(j,root,offset,safe,right,left){
    if(!safe||!Number.isFinite(offset)||Math.abs(offset)<1e-6||Math.abs(offset)>.041||!right||!left||right.children.length||left.children.length||j.body.parent!==root||j.torso.parent!==j.body||j.head?.parent!==j.torso||j.armL.shoulder.parent!==j.torso||j.armR.shoulder.parent!==j.torso)return 0;
    j.body.updateWorldMatrix(true,true);j.head.getWorldPosition(this.v);j.body.worldToLocal(this.v);this.v.sub(j.torso.position);
    const scale=j.body.scale.x;if(!Number.isFinite(scale)||scale<.1||this.v.y<.15)return 0;
    const angle=Math.max(-.09,Math.min(.09,Math.atan2(.80*offset/scale,this.v.y)));
    this.old.copy(j.torso.quaternion);j.torso.quaternion.premultiply(this.turn.setFromAxisAngle(this.axis,angle));
    this.undo.copy(j.torso.quaternion).invert().multiply(this.old);
    j.head.quaternion.premultiply(this.undo);this.partial.copy(this.undo).slerp(this.identity,.5);
    j.armL.shoulder.quaternion.premultiply(this.partial);j.armR.shoulder.quaternion.premultiply(this.partial);
    return angle;
  }
}
