import {t as createGame,In as world2Spaces,Jn as DUNGEON_DEFS,hr as toWorld} from '../current/game/assets/create-game-DiBP3iiC.js';
import {dungeonArtLayout} from './dungeon-art-layout.js';
const rows=[];
for(const seed of [42,43,123]){const g=createGame({seed,mapId:'moontrail',worldV:2});const d=world2Spaces(seed,'moontrail').dungeons.find(d=>d.id==='flooded_shrine');const door=dungeonArtLayout(d,DUNGEON_DEFS[d.id])[0];const c=Math.cos(door.yaw),s=Math.sin(door.yaw),h0=g.heightAt(door.x,door.z);const h=(x,z)=>g.heightAt(door.x+c*x+s*z,door.z-s*x+c*z)-h0;const terrain=[];for(let i=0;i<=80;i++){const row=[];for(let j=0;j<=120;j++)row.push(h(-10+i*.25,-10+j*.25));terrain.push(row);}const slots=d.slots.map(slot=>({name:slot.name,x:c*(slot.x-door.x)-s*(slot.z-door.z),z:s*(slot.x-door.x)+c*(slot.z-door.z)}));rows.push({seed,door,h0,water:g.waterLevel-h0,terrain,slots,grid:{x:-10,z:-10,step:.25},roomDef:DUNGEON_DEFS[d.id].rooms});}
console.log(JSON.stringify(rows));
