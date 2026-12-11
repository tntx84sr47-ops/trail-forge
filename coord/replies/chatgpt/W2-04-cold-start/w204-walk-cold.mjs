import {t as createGame} from './game/assets/create-game-DiBP3iiC.js';
import {performance} from 'node:perf_hooks';
const [v,s,d]=process.argv.slice(2).map(Number);const g=createGame({seed:s,worldV:v,mapId:'moontrail'});g.command({type:'setChildMode',on:true});const p=g.state.player.position;
if(d)g.command({type:'walkTo',x:p.x+d,z:p.z});let a=performance.now();g.step();const firstMs=performance.now()-a;g.drainEvents();const next=[];for(let i=0;i<10;i++){a=performance.now();g.step();next.push(performance.now()-a);g.drainEvents();}console.log(JSON.stringify({worldV:v,seed:s,meters:d,firstMs,nextMax:Math.max(...next),walkActive:!!g.state.walkTarget}));
