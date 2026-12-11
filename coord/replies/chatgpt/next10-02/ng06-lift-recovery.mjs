// Offline planned lift recovery. Safety/authority cancellation remains immediate.
import {LiftBalanceReview} from './ng06-lift-balance-v2.mjs';
export class LiftRecoveryReview extends LiftBalanceReview {
 constructor(T,j,root){super(T,j,root);this.depth=0;this.pitch=0;this.startD=0;this.startP=0;this.elapsed=0;this.wasRequested=false;}
 reset(){this.release();this.depth=this.pitch=this.startD=this.startP=this.elapsed=0;this.wasRequested=false;}
 step(safe,requested,dt,depth,pitch,load,goal){
  if(!safe||!Number.isFinite(dt+depth+pitch+load+goal)||dt<=0||dt>.1||depth<0||depth>.35||pitch<0||pitch>.85){this.reset();return false;}
  if(requested){
   this.elapsed=0;this.wasRequested=true;
   const approach=(current,target,rate)=>current+Math.max(-rate*dt,Math.min(rate*dt,target-current));
   this.depth=approach(this.depth,depth,.8);this.pitch=approach(this.pitch,pitch,1.8);
  }else{
   if(this.wasRequested){this.startD=this.depth;this.startP=this.pitch;this.elapsed=0;this.wasRequested=false;}
   this.elapsed=Math.min(.60,this.elapsed+dt);const u=this.elapsed/.60,w=1-u*u*(3-2*u);
   this.depth=this.startD*w;this.pitch=this.startP*w;
  }
  if(!super.apply(true,this.depth,this.pitch,load,goal,true)){this.release();return false;}return true;
 }
}
