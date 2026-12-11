import {t as createGame,In as world2Spaces,Jn as DUNGEON_DEFS} from '../current/game/assets/create-game-DiBP3iiC.js';
import {dungeonArtLayout} from './dungeon-art-layout.js';
const seed=42,g=createGame({seed,mapId:'moontrail',worldV:2}),d=world2Spaces(seed,'moontrail').dungeons.find(d=>d.id==='flooded_shrine'),door=dungeonArtLayout(d,DUNGEON_DEFS[d.id])[0];
const c=Math.cos(door.yaw),s=Math.sin(door.yaw),h0=g.heightAt(door.x,door.z),step=.5,xmin=-42,zmin=-42,nx=169,nz=189;
const terrain=[];let nearest=null;
for(let i=0;i<nx;i++){const row=[];for(let j=0;j<nz;j++){const x=xmin+i*step,z=zmin+j*step,y=g.heightAt(door.x+c*x+s*z,door.z-s*x+c*z)-h0;row.push(y);if(y<g.waterLevel-h0&&(!nearest||Math.hypot(x,z)<nearest.distance))nearest={x,z,y,distance:Math.hypot(x,z)};}terrain.push(row);}
const toLocal=(a)=>({x:c*(a.x-door.x)-s*(a.z-door.z),z:s*(a.x-door.x)+c*(a.z-door.z)});
const resources=g.state.resources.map(a=>({...a,...toLocal(a),y:a.y-h0})).filter(a=>a.x>=-42&&a.x<=42&&a.z>=-42&&a.z<=52);
const lake=toLocal(g.state.lake);
const slots=d.slots.map(a=>({name:a.name,x:c*(a.x-door.x)-s*(a.z-door.z),z:s*(a.x-door.x)+c*(a.z-door.z)}));
console.error({keys:Object.keys(g),state:Object.keys(g.state),nearest});
console.log(JSON.stringify({seed,door,h0,water:g.waterLevel-h0,grid:{x:xmin,z:zmin,step},terrain,slots,nearest,resources,lake}));
