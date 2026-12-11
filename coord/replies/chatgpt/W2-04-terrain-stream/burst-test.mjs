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
const rows=[];
for(const seed of [42,43])for(const tier of ['low','high'])for(const mode of ['base','fixed']){
 const h=start(mode,seed,tier);const {worker,camera,tick,stat}=h;
 const allHash=()=>{const hash=createHash('sha256');for(const [k,a] of Object.entries(h.stream.geo.attributes)){hash.update(k);hash.update(Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength));}const a=h.stream.geo.index.array;return hash.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength)).digest('hex');};
 h.game.state.terrainDelta=delta(1,120);tick();h.game.state.terrainDelta=delta(2,220);camera.x=160;tick();h.game.state.terrainDelta=delta(3,80);camera.x=240;tick();const queued=worker.requests.map(m=>[m.type,m.delta?.rev??null]);worker.process();worker.deliver();tick();
 // Newer revision arriving during the first morph must be applied eventually, without interleaving grids.
 h.game.state.terrainDelta=delta(4,180);camera.x=320;let interruptions=0;for(let i=0;i<220;i++){const before=stat();worker.process();worker.deliver();tick();const after=stat();if(before.morphing&&after.builds>before.builds)interruptions++;if(i>40&&!worker.requests.length&&!worker.out.length&&!after.pending&&!after.morphing)break;}
 assert.equal(stat().cx,320);assert(!stat().pending&&!stat().morphing);const final=allHash(),sentRevs=worker.sent.filter(m=>m.type==='delta').map(m=>m.rev);assert.equal(sentRevs.at(-1),4);h.stream.geo.dispose();assert(worker.terminated);const row={seed,tier,mode,queued,sentRevs,interruptions,builds:stat().builds,final};rows.push(row);console.log(JSON.stringify(row));if(mode==='fixed'){const a=rows.at(-2);assert.deepEqual(queued,[['delta',1]]);assert.deepEqual(sentRevs,[1,4]);assert.equal(interruptions,0);assert.equal(final,a.final);}else{assert.equal(queued.length,3);assert(interruptions>0);}
}
console.log(JSON.stringify({pairs:4,allAttributesAndIndexParity:4,burstCoalesced:4,baselineInterrupted:4,fixedInterrupted:0}));
