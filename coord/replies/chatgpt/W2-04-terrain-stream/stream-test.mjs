import assert from 'node:assert/strict';import vm from 'node:vm';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';import {performance as realPerf} from 'node:perf_hooks';
import {t as createGame,Ln as terrain} from '../w204-opt/game/assets/create-game-DiBP3iiC.js';
globalThis.localStorage={getItem:()=>null,setItem(){}};const {terrainStream:base}=await import('../w204-opt/game/assets/w204-stream-base.mjs');const {terrainStream:fixed}=await import('../w204-opt/game/assets/w204-stream-fixed.mjs');
const baseWorker=readFileSync(new URL('../w204-opt/game/assets/terrain-worker-ByV5pY90.js',import.meta.url),'utf8'),fixedWorker=readFileSync(new URL('./worker-fixed.js',import.meta.url),'utf8');
let active,workerCode,now=0;Object.defineProperty(globalThis,'performance',{value:{now:()=>now},configurable:true});
class ControlledWorker {
 constructor(){this.requests=[];this.out=[];this.sent=[];this.terminated=false;const self={postMessage:(data,transfer=[])=>this.out.push(structuredClone(data,{transfer}))};this.self=self;vm.runInNewContext(workerCode,{self,performance:realPerf});active=this;}
 postMessage(m){this.sent.push({type:m.type,id:m.id,rev:m.delta?.rev});this.requests.push(structuredClone(m));}
 process(){while(this.requests.length)this.self.onmessage({data:this.requests.shift()});}
 deliver(){while(this.out.length)this.onmessage({data:this.out.shift()});}
 terminate(){this.terminated=true;}
}
globalThis.Worker=ControlledWorker;
function delta(rev,cm){const b=Buffer.alloc(578);for(let z=1;z<16;z++)for(let x=1;x<16;x++)b.writeInt16LE(cm,(z*17+x)*2);return {v:1,base:2,rev,tiles:{'0,0':b.toString('base64')}}}
function start(mode,seed,tier){workerCode=mode==='base'?baseWorker:fixedWorker;now=0;const game=createGame({seed,mapId:'moontrail',worldV:2}),model=terrain(seed,'moontrail',2).world2,stream=(mode==='base'?base:fixed)(game,model,tier,1000);const worker=active,mesh={},camera={x:0,z:0,getWorldPosition(v){return v.set(this.x,0,this.z)}};stream.attach(mesh);worker.process();assert.equal(worker.out.length,0);const tick=()=>{now+=17;mesh.onBeforeRender(null,null,camera)};const stat=()=>({...globalThis.__tfTerrain});const pos=()=>stream.geo.attributes.position.array;const hash=()=>createHash('sha256').update(Buffer.from(pos().buffer)).digest('hex');return {game,stream,worker,camera,tick,stat,pos,hash};}
function finish(h){for(let i=0;i<160;i++){h.worker.process();h.worker.deliver();h.tick();if(!h.worker.requests.length&&!h.worker.out.length&&!h.stat().pending&&!h.stat().morphing&&i>40)break;}assert(!h.stat().pending&&!h.stat().morphing);}
const results=[];
for(const seed of [42,43])for(const tier of ['low','high'])for(const mode of ['base','fixed']){
 const h=start(mode,seed,tier);const {worker,camera,tick,stat}=h;h.game.state.terrainDelta=delta(1,120);tick();assert.equal(worker.requests[0].type,'delta');camera.x=160;tick();const inFlight=worker.requests.length;worker.process();const responses=worker.out.map(m=>({type:m.type,id:m.id}));worker.deliver();tick();const first=stat();tick();const second=stat();const interrupted=second.builds>first.builds&&first.morphing;finish(h);const final=h.hash(),centre=[stat().cx,stat().cz];
 // Unchanged content with higher rev, and then move again: no deadlock on ack path.
 h.game.state.terrainDelta=delta(2,120);tick();worker.process();const unchanged=worker.out.map(m=>m.type);worker.deliver();tick();camera.x=320;finish(h);const final2=h.hash();assert.equal(stat().cx,320);assert(!stat().pending);h.stream.geo.dispose();assert(worker.terminated);
 const result={seed,tier,mode,inFlight,responses,interrupted,firstBuilds:first.builds,secondBuilds:second.builds,centre,final,unchanged,final2,finalBuilds:stat().builds};results.push(result);console.log(JSON.stringify(result));
 if(mode==='base'){assert.equal(inFlight,2);assert(interrupted);assert.equal(unchanged.length,0);}else{assert.equal(inFlight,1);assert(!interrupted);assert.deepEqual(unchanged,['unchanged']);const prior=results.at(-2);assert.deepEqual(centre,prior.centre);assert.equal(final,prior.final);assert.equal(final2,prior.final2);}
}
console.log(JSON.stringify({pairs:4,baselineRace:4,fixedRace:0,finalGeometryParity:8,unchangedAck:4}));
