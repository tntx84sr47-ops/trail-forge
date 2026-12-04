import * as THREE from 'three';
import type {Game} from '@shared/index.ts';
import {activeSites} from '@shared/quest-sites.ts';

/** Cosmetic guidance only. One instanced ground ring per active target; never affects collisions. */
export class QuestSiteMarkers {
 readonly group=new THREE.Group();
 private readonly ring:THREE.InstancedMesh;
 private readonly dummy=new THREE.Object3D();
 private last='';
 constructor(){
  const geometry=new THREE.RingGeometry(.88,1,48);
  geometry.rotateX(-Math.PI/2);
  const material=new THREE.MeshBasicMaterial({color:0xe7c177,transparent:true,opacity:.75,depthWrite:false,side:THREE.DoubleSide});
  this.ring=new THREE.InstancedMesh(geometry,material,32);
  this.ring.count=0;this.ring.frustumCulled=false;this.ring.name='quest-site-markers';
  this.group.add(this.ring);
 }
 update(game:Game){
  const pos=game.state.player.position;
  const sites=activeSites(game.state).filter(s=>Math.hypot(s.x-pos.x,s.z-pos.z)<=100).sort((a,b)=>Math.hypot(a.x-pos.x,a.z-pos.z)-Math.hypot(b.x-pos.x,b.z-pos.z)).slice(0,32);
  const key=game.state.seed+':'+game.state.mapId+':'+game.state.worldV+':'+sites.map(s=>s.id).join('|');
  if(this.last===key)return;this.last=key;
  let n=0;for(const s of sites){
   // Small location beacon rather than huge flat ring intersecting steep terrain.
   const radius=Math.min(2.5,Math.max(1,s.radius*.18));
   this.dummy.position.set(s.x,game.heightAt(s.x,s.z)+.1,s.z);this.dummy.scale.set(radius,1,radius);
   this.dummy.updateMatrix();this.ring.setMatrixAt(n++,this.dummy.matrix);
  }
  this.ring.count=n;this.ring.instanceMatrix.needsUpdate=true;
 }
 dispose(){this.group.remove(this.ring);this.ring.geometry.dispose();(this.ring.material as THREE.Material).dispose();}
}
