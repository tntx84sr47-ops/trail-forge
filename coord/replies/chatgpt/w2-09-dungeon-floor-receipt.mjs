import assert from 'node:assert/strict';
import * as THREE from 'three';
import {t as createGame,In as world2Spaces,Jn as DUNGEON_DEFS} from '../current/game/assets/create-game-DiBP3iiC.js';
import {dungeonArtLayout} from './dungeon-art-layout.js';
import {dungeonFloorSeat} from './dungeon-floor-seat.js';
import {dungeonModules} from './dungeon-recipes.js';
import {DungeonRoom} from './dungeon-view.js';
const seeds=[...Array.from({length:32},(_,i)=>i),42,43,123,56584];
const rows=[];let meshChecks=0;
for(const seed of seeds)for(const mapId of ['moontrail','florida']){
 const g=createGame({seed,mapId,worldV:2});const height=(x,z)=>g.heightAt(x,z);
 for(const d of world2Spaces(seed,mapId).dungeons.filter(d=>d.mapId===mapId)){
 const def=DUNGEON_DEFS[d.id];const tiles=dungeonArtLayout(d,def).filter(m=>m.id==='floor');
 const base=dungeonModules(d.id).find(m=>m.id==='floor').parts[0];assert.deepEqual(base.size,[2,.25,2]);assert.deepEqual(base.pos,[0,.125,0]);
 let beforeBuried=0,afterBuried=0,beforeFull=0,afterFull=0,lifted=0,wet=0,steep=0,maxLift=0,minSupport=Infinity;const placed=[];
 for(const m of tiles){const {x,z}=m;const old=Math.min(height(x,z),height(x-1,z-1),height(x+1,z-1),height(x-1,z+1),height(x+1,z+1))-.2;const y=dungeonFloorSeat(x,z,old,height,g.waterLevel);const samples=[];for(let ix=-2;ix<=2;ix++)for(let iz=-2;iz<=2;iz++)samples.push(height(x+ix*.5,z+iz*.5));const lo=Math.min(...samples),hi=Math.max(...samples);const b=samples.filter(h=>h>old+.255).length,a=samples.filter(h=>h>y+.255).length;beforeBuried+=b;afterBuried+=a;beforeFull+=Number(b===25);afterFull+=Number(a===25);wet+=Number(lo<g.waterLevel+.1);steep+=Number(hi-lo>.18);assert(a<=b);if(y!==old){lifted++;maxLift=Math.max(maxLift,y-old);minSupport=Math.min(minSupport,lo-y);assert(y>old&&y-old<=.18&&lo-y>=.05-1e-9&&a===0&&lo>=g.waterLevel+.1&&hi-lo<=.18);}placed.push({...m,y});}
 if(seed===42){const room=new DungeonRoom(d.id,placed);const mesh=room.group.children.find(o=>o.isInstancedMesh);const parts=dungeonModules(d.id).find(m=>m.id==='floor').parts;assert.equal(mesh.count,placed.length*parts.length);const matrix=new THREE.Matrix4();for(let i=0;i<placed.length;i++){mesh.getMatrixAt(i*parts.length,matrix);const p=new THREE.Vector3().setFromMatrixPosition(matrix);assert(Math.abs(p.x-placed[i].x)<.0001&&Math.abs(p.z-placed[i].z)<.0001&&Math.abs(p.y-placed[i].y-.125)<.0001);meshChecks++;}room.dispose();}
 rows.push({seed,mapId,id:d.id,tiles:tiles.length,samples:tiles.length*25,beforeBuried,afterBuried,beforeFull,afterFull,lifted,wet,steep,maxLift,minSupport:Number.isFinite(minSupport)?minSupport:null});
 }}
const guards=[['flat',()=>10,0,9.8,9.8],['gentle',(x,z)=>10+.06*x,0,9.74,9.83],['steep',(x,z)=>10+.4*x,0,9.4,9.4],['wet',()=>.1,.2,-.1,-.1],['invalid',()=>NaN,0,9.8,9.8]];for(const [name,h,w,old,want]of guards)assert(Math.abs(dungeonFloorSeat(0,0,old,h,w)-want)<1e-9,name);
const summary={};for(const k of ['tiles','samples','beforeBuried','afterBuried','beforeFull','afterFull','lifted','wet','steep'])summary[k]=rows.reduce((n,r)=>n+r[k],0);summary.maxLift=Math.max(...rows.map(r=>r.maxLift));summary.minSupport=Math.min(...rows.filter(r=>r.minSupport!==null).map(r=>r.minSupport));console.log(JSON.stringify({three:THREE.REVISION,summary,meshChecks,guards:guards.length,rows},null,2));
