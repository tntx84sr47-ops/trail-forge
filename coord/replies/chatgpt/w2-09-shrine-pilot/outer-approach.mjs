import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {t as createGame} from '../newer/game/assets/create-game-DYeFn_qJ.js';
import {o as world2Spaces,O as DUNGEON_DEFS} from '../newer/game/assets/spaces-DU3fjeeg.js';
import {dungeonArtLayout} from './dungeon-art-layout-newer.js';
// Offline terrain and conservative disc envelopes only. Not collision or navigation.
const prior=JSON.parse(readFileSync(process.argv[2],'utf8'));
const plans=JSON.parse(readFileSync(process.argv[3],'utf8'));
const angle=(a,d)=>Math.atan(Math.abs(a)/d)*180/Math.PI;
const step=.05, nx=121, nz=135, X=i=>(i-60)*step,Z=j=>-12.05+j*step, half=.35;
const off=Array.from({length:15},(_,i)=>(i-7)*step);
let queries=0;const rows=[];
for(const r of prior.rows.filter(r=>r.chose==='offset')){
 const seed=r.seed,g=createGame({seed,mapId:'moontrail',worldV:2}),d=world2Spaces(seed,'moontrail').dungeons.find(q=>q.id==='flooded_shrine'),p=dungeonArtLayout(d,DUNGEON_DEFS[d.id])[0];
 assert.deepEqual(p,r.door);const c=Math.cos(p.yaw),s=Math.sin(p.yaw),y=g.heightAt(p.x,p.z),water=g.waterLevel-y;
 const h=(x,z)=>{queries++;return g.heightAt(p.x+c*x+s*z,p.z-s*x+c*z)-y;};
 const local=a=>({x:c*(a.x-p.x)-s*(a.z-p.z),z:s*(a.x-p.x)+c*(a.z-p.z)});
 const obstacles=[...g.state.resources.map(a=>({...local(a),r:1.05,kind:'resource'})),...plans[seed].accepted.filter(a=>['tree','rock','bush'].includes(a.kind)).map(a=>({...a,r:a.radius+half,kind:a.kind}))].filter(a=>Math.abs(a.x)<9&&a.z>-19&&a.z<7);
 const blocked=(x,z)=>obstacles.some(a=>Math.hypot(x-a.x,z-a.z)<a.r);
 // Precompute grid with margin for cross strip, using exact source heightAt.
 const grid=Array.from({length:nz},(_,j)=>Array.from({length:nx+14},(_,i)=>h(X(i-7),Z(j))));
 const cross=grid.map((hs,j)=>Array.from({length:nx},(_,i)=>{const a=hs.slice(i,i+15);return {ok:Math.min(...a)>=water+.1&&!blocked(X(i),Z(j)),m:Math.max(...a.slice(1).map((v,k)=>angle(v-a[k],step)))};}));
 // Monotone exterior connector with free outer start, exact prior inner start.
 let dp=cross[0].map(a=>a.ok?{m:a.m,len:0}:null),parents=[];
 for(let j=1;j<nz;j++){const next=Array(nx).fill(null),parent=Array(nx).fill(-1);for(let i=0;i<nx;i++){if(!cross[j][i].ok)continue;for(let k=Math.max(0,i-1);k<=Math.min(nx-1,i+1);k++){if(!dp[k])continue;const l=Math.hypot(step,(i-k)*step);if(blocked((X(i)+X(k))/2,(Z(j)+Z(j-1))/2))continue;let m=Math.max(dp[k].m,cross[j][i].m);for(let a=0;a<15;a++)m=Math.max(m,angle(grid[j][i+a]-grid[j-1][k+a],l));const v={m,len:dp[k].len+l};if(!next[i]||v.m<next[i].m-1e-10||(Math.abs(v.m-next[i].m)<1e-10&&v.len<next[i].len)){next[i]=v;parent[i]=k;}}}parents.push(parent);dp=next;}
 let target=Math.round(r.path[0].x/step)+60;assert(Math.abs(X(target)-r.path[0].x)<1e-9&&Math.abs(Z(nz-1)-r.path[0].z)<1e-9);
 let outer=null,coarse=dp[target];if(coarse){outer=[{x:X(target),z:Z(nz-1)}];for(let j=nz-2;j>=0;j--){target=parents[j][target];assert(target>=0);outer.push({x:X(target),z:Z(j)});}outer.reverse();}
 function verify(path,width){if(!path)return null;const offsets=Array.from({length:Math.round(width/.025)+1},(_,i)=>-width/2+i*.025);let maxLong=0,maxCross=0,minDry=Infinity,minDisc=Infinity,samples=0,worst=null;for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i],length=Math.hypot(b.x-a.x,b.z-a.z),n=Math.ceil(length/.0125);let prev=null;for(let k=0;k<=n;k++){const x=a.x+(b.x-a.x)*k/n,z=a.z+(b.z-a.z)*k/n,hs=offsets.map(o=>h(x+o,z));samples+=hs.length;minDry=Math.min(minDry,...hs.map(v=>v-water));for(const q of obstacles)minDisc=Math.min(minDisc,Math.hypot(q.x-x,q.z-z)-q.r);const cr=Math.max(...hs.slice(1).map((v,j)=>angle(v-hs[j],.025))),lo=prev?Math.max(...hs.map((v,j)=>angle(v-prev[j],length/n))):0;if(Math.max(cr,lo)>Math.max(maxLong,maxCross))worst={x,z,grade:Math.max(cr,lo)};maxLong=Math.max(maxLong,lo);maxCross=Math.max(maxCross,cr);prev=hs;}}
 const maxGrade=Math.max(maxLong,maxCross);return {width,samples,maxLong,maxCross,maxGrade,minDry,minDisc:Number.isFinite(minDisc)?minDisc:null,worst,pass:maxGrade<=20&&minDry>=.1&&minDisc>=0};}
 const outer70=verify(outer,.7),inner70=verify(r.path,.7),inner50=verify(r.path,.5);
 const world=path=>path?.map(a=>({...a,world_x:p.x+c*a.x+s*a.z,world_z:p.z-s*a.x+c*a.z}));
 rows.push({seed,coarse,outer70,inner70,inner50,outer:world(outer),inner:world(r.path),obstacles:obstacles.length,pass:!!(outer70?.pass&&inner70.pass),status:'REVIEW-HOLD'});
 console.log(seed,outer70?.maxGrade.toFixed(3),inner70.maxGrade.toFixed(3),inner50.maxGrade.toFixed(3),rows.at(-1).pass);
}
const out={scope:'offline local terrain strip and conservative disc audit; no exterior world connectivity, architecture collision, navigation or art acceptance',queries,policy:{outerZ:-12.05,innerJoinZ:-5.35,outerX:[-3,3],width:.7,gradeMax:20,wetClearance:.1,resourceRadius:1.05},rows};writeFileSync(process.argv[4],JSON.stringify(out));console.log('queries',queries,'pass',rows.filter(r=>r.pass).length);
