import * as THREE from 'three';
import {t as createGame,In as world2Spaces,Jn as DUNGEON_DEFS} from '../current/game/assets/create-game-DiBP3iiC.js';
import {dungeonArtLayout} from './dungeon-art-layout.js';
import {dungeonEntryArt} from './dungeon-entry-art.js';
import {DUNGEON_IDS,PALETTE,dungeonModules} from './dungeon-recipes.js';
import {DungeonRoom} from './dungeon-view.js';
import {DUNGEON_FINISH} from './dungeon-finish-model.js';
THREE.TextureLoader.prototype.load=()=>new THREE.Texture();
const out=[]; const orientation=[];
for (const seed of [...Array.from({length:32},(_,i)=>i),42,43,123,56584]) for(const mapId of ['moontrail','florida']) for (const d of world2Spaces(seed,mapId).dungeons.filter(d=>d.mapId===mapId)) {
 const m=dungeonArtLayout(d,DUNGEON_DEFS[d.id])[0]; const dot=Math.sin(m.yaw)*d.fx+Math.cos(m.yaw)*d.fz;
 orientation.push({seed,id:d.id,dot});
}
for (const mapId of ['moontrail','florida']) {
 const g=createGame({seed:42,mapId,worldV:2});
 for (const d of world2Spaces(42,mapId).dungeons.filter(d=>d.mapId===mapId)) {
  const mods=dungeonArtLayout(d,DUNGEON_DEFS[d.id]).slice(0,5), door=mods[0], c=Math.cos(door.yaw),s=Math.sin(door.yaw),h0=g.heightAt(door.x,door.z);
  const local=(x,z)=>[c*(x-door.x)-s*(z-door.z),s*(x-door.x)+c*(z-door.z)];
  const h=(x,z)=>g.heightAt(door.x+c*x+s*z,door.z-s*x+c*z)-h0;
  const placed=mods.map(m=>{const [x,z]=local(m.x,m.z);return {...m,x,z,y:g.heightAt(m.x,m.z)-h0-(m.id==='wall'?1.2:.1),yaw:m.yaw-door.yaw};});
  const terrain=[]; const step=.25;for(let i=0;i<=48;i++){const row=[];for(let j=0;j<=56;j++)row.push(h(-6+i*step,-8+j*step));terrain.push(row);}
  const versions={}; const revised=dungeonEntryArt(d.id);const candidate={...revised,parts:revised.parts.map(p=>({...p,pos:[p.pos[0],p.pos[1],-p.pos[2]]}))};
  for(const [mode,extra] of [['base',[]],['preview',[candidate]],['outward',[revised]]]) {
   const room=new DungeonRoom(d.id,placed,extra); const batches=[];
   for(const mesh of room.group.children){const g=mesh.geometry;const p=g.attributes.position,n=g.attributes.normal;const m=new THREE.Matrix4();const instances=[];
    for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,m);instances.push({matrix:Array.from(m.elements),palette:g.attributes.iPalette.getX(i),surface:g.attributes.iSurface.getX(i)});}
    batches.push({positions:Array.from(p.array),normals:Array.from(n.array),index:Array.from(g.index.array),instances});
   } versions[mode]=batches; room.dispose();
  }
  out.push({id:d.id,mapId,seed:42,h0,water:g.waterLevel-h0,orientation:Math.sin(door.yaw)*d.fx+Math.cos(door.yaw)*d.fz,terrain,placed,versions,finish:DUNGEON_FINISH[d.id]});
 }
}
console.log(JSON.stringify({three:THREE.REVISION,palette:PALETTE,orientation,rows:out}));
