/** Two real browser replicas; fixture placement and prior chapter setup only.
 * Site and crew-mark goals must be emitted by the world tick, never by the test signal endpoint.
 */
import {test,expect,type Page} from '@playwright/test';
import {spawn,type ChildProcess} from 'node:child_process';
import {mkdtempSync,readFileSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {launch,tap,centerOf} from './helpers/touch';
const PORT=3878,QUERY=`?gpu=1&server=ws://127.0.0.1:${PORT}/tf-ws`;
let server:ChildProcess;
test.beforeAll(async()=>{
 server=spawn('node',['server/dist/tf2.mjs'],{env:{...process.env,PORT:String(PORT),TF_TEST:'1',TF_DATA:mkdtempSync(join(tmpdir(),'tf-t24-'))},stdio:'ignore'});
 await new Promise(r=>setTimeout(r,1500));
 mkdirSync('qa-output',{recursive:true});
});
test.afterAll(()=>{server?.kill();});
async function api(path:string){
 const res=await fetch(`http://127.0.0.1:${PORT}/tf-test/${path}`);
 expect(res.ok).toBe(true);const j=await res.json();expect(j.ok).toBe(true);return j;
}
const ev=(page:Page,expr:string)=>page.evaluate(`(()=>{const tf=window.__tf;return ${expr};})()`);
const when=(page:Page,expr:string,timeout=60000)=>page.waitForFunction(`(()=>{const tf=window.__tf;try{return !!(${expr});}catch{return false;}})()`,null,{timeout});
test('remote player claims actual sites, early visit is harmless, crew marks exactly once',async()=>{
 test.setTimeout(600000);
 const A=await launch({width:956,height:440},QUERY);
 let B:Awaited<ReturnType<typeof launch>>|undefined;
 const errors:string[]=[];A.page.on('pageerror',e=>errors.push(e.message));
 try{
  await ev(A.page,"tf.state.parental.profile='adult'");
  await ev(A.page,"tf.net.createRoom('family')");
  await when(A.page,'tf.net.room?.code',30000);
  const code=String(await ev(A.page,'tf.net.room.code'));
  B=await launch({width:956,height:440},QUERY);B.page.on('pageerror',e=>errors.push(e.message));
  await ev(B.page,"tf.state.parental.profile='adult'");
  await ev(B.page,`tf.net.joinRoom(${JSON.stringify(code)})`);
  for(const p of [A,B]){
   await when(p.page,'tf.online?.stats?.snaps>0',150000);
   await p.page.evaluate(()=>{
    const tf=(window as any).__tf;tf.command({type:'setQuality',q:'low'});
    const gate=document.getElementById('rotateGate');if(gate)gate.hidden=true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    document.getElementById('tutSkip')?.click();
   });
   if(await ev(p.page,'tf.state.panel==="together"')){
    await p.page.waitForSelector('.pn-x',{state:'visible'});
    await tap(p.cdp,await centerOf(p.page,'.pn-x'),70);
    await when(p.page,'tf.state.panel===null',15000);
   }
  }
  await when(A.page,'tf.net.room.members.length===2',30000);
  const a=String(await ev(A.page,'tf.net.playerId')),b=String(await ev(B.page,'tf.net.playerId'));
  expect(a).not.toBe(b);
  const wm=JSON.parse(readFileSync('data/world-map.json','utf8'));
  const k=await ev(A.page,'tf.state.worldV===2')?1:.28;
  const poi=wm.poi.find((p:any)=>p.signal==='poi:moon_grotto');
  const site={x:poi.x*k,z:poi.z*k},far={x:site.x-140,z:site.z-140};
  const marks=[[-34,22],[18,46],[52,-14]].map(([dx,dz])=>({x:wm.lake.x*k+dx*1.6,z:wm.lake.z*k+dz*1.6}));
  const place=(id:string,p:{x:number;z:number})=>api(`place?room=${code}&id=${id}&x=${p.x}&z=${p.z}`);
  const quest=(extra='')=>api(`quest?room=${code}${extra}`);
  const position=(page:Page,p:{x:number;z:number})=>page.waitForFunction(({x,z})=>{
   const pos=(window as any).__tf?.state?.player?.position;
   return !!pos&&Math.hypot(pos.x-x,pos.z-z)<4;
  },p,{timeout:60000});
  await place(a,far);await place(b,site);await position(B.page,site);
  await B.page.waitForTimeout(2200);
  expect((await quest()).active.ch3_shrine).toBeUndefined();
  expect(await ev(B.page,"!!tf.state.quests.flags['site:moon_grotto']")).toBe(false);
  await place(b,far);await position(B.page,far);
  await quest('&done=prologue,ch1_bridge,ch2_net');
  await when(A.page,"tf.state.quests.active.ch3_shrine?.step==='enter'");
  await place(b,site);
  await expect.poll(async()=>(await quest()).active.ch3_shrine?.step,{timeout:30000}).toBe('grotto');
  await when(A.page,"tf.state.quests.active.ch3_shrine?.step==='grotto'");
  await when(B.page,"tf.state.quests.active.ch3_shrine?.step==='grotto'");
  // Puzzle fixture only; actual crew marks must be visited.
  await place(b,far);await position(B.page,far);
  await quest('&signal=puzzle:moon_plates');
  await when(A.page,"tf.state.quests.active.ch3_shrine?.step==='crew_marks'");
  await place(b,marks[0]!);
  await expect.poll(async()=>(await quest()).active.ch3_shrine?.count,{timeout:30000}).toBe(1);
  await place(a,marks[0]!);await position(A.page,marks[0]!);
  await A.page.waitForTimeout(2200);
  expect((await quest()).active.ch3_shrine?.count).toBe(1);
  await place(a,marks[1]!);await place(b,marks[1]!);
  await expect.poll(async()=>(await quest()).active.ch3_shrine?.count,{timeout:30000}).toBe(2);
  await place(b,marks[2]!);
  await expect.poll(async()=>(await quest()).active.ch3_shrine?.step,{timeout:30000}).toBe('boss_tinnik');
  for(const p of [A,B])await when(p.page,"tf.state.quests.active.ch3_shrine?.step==='boss_tinnik'");
  expect(errors).toEqual([]);
  // Evidence: both actual browser clients agree with authoritative server.
  await A.page.screenshot({path:'qa-output/t24-host.png',timeout:120000});
  await B.page.screenshot({path:'qa-output/t24-guest.png',timeout:120000});
 }catch(error){
  for(const [name,p] of [['host',A],['guest',B]] as const)if(p){
   await p.page.screenshot({path:'qa-output/failure-'+name+'.png',timeout:20000}).catch(()=>{});
  }
  throw error;
 }finally{await B?.browser.close();await A.browser.close();}
});
