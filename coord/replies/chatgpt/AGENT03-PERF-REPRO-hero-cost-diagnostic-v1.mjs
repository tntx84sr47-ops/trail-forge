// Private HERO diagnostic; no engine edits. Copy to checkout root.
// node agent03-hero-cost.mjs http://127.0.0.1:4851/ EXACT_SHORT_SHA OUT_DIR
import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';

const head={herohead:'authored',herohair:'regional',heroneck:'bridge',heroeyes:'optics'};
const outfit={herooutfit:'upper',herouppermotion:'1',herolower:'tailored',herodeform:'dqs',herowaist:'fitted'};
const h=['authoredActive','regionalHairActive','neckActive','eyeOpticsActive'];
const o=['upperActive','upperMotionActive','lowerActive'];
export const cases=[
  {id:'legacy',flags:{heroart:'0'},active:[]},
  {id:'pilot',flags:{},active:[]},
  {id:'head',flags:head,active:h},
  {id:'outfit',flags:outfit,active:o},
  {id:'combined',flags:{...head,...outfit},active:[...h,...o]}
];
export const look={gender:'male',height:.5,build:.5,skin:1,hairStyle:'short',hairColor:'#15100c',beard:'none',top:'long',topColor:'#9eb6d4',bottom:'jeans',bottomColor:'#2c3340',shoes:'boots',shoeColor:'#4a3020'};
const fields=['ms','neckMs','lowerDqsMs','surfaceSkinTriangles','regionalCapTriangles','regionalGroomTriangles','neckTriangles','upperTriangles','lowerTriangles','eyeTriangles','eyeLashTriangles'];
export function validateSample(s,c,sha){
  if(s.sha!==sha||s.stats?.quality!=='high'||s.saver||s.player!=='hero'||s.visible!=='visible')throw Error('state/build mismatch '+c.id);
  for(const [k,v] of Object.entries(look))if(s.look?.[k]!==v)throw Error('look mismatch '+k);
  if(!s.art)throw Error('missing hero stats');
  for(const k of fields)if(!Number.isFinite(s.art[k])||s.art[k]<0)throw Error('invalid metric '+k);
  for(const k of ['drawCalls','triangles','geometries','textures'])if(!Number.isFinite(s.stats[k])||s.stats[k]<0)throw Error('invalid scene counter '+k);
  for(const k of [...h,...o]){
    if(!Number.isSafeInteger(s.art[k])||s.art[k]<0)throw Error('invalid active counter '+k);
    if(c.active.includes(k)?s.art[k]===0:s.art[k]!==0)throw Error('activation mismatch '+k);
  }
  if(c.id==='legacy'&&s.art.skipped!=='flag')throw Error('legacy flag not verified');
  if(c.id!=='legacy'&&!(s.art.mounted>0))throw Error('body mount absent');
  if(c.active.includes('lowerActive')&&s.art.lowerDqs!==true)throw Error('DQS inactive');
  if(c.active.includes('regionalHairActive')&&!(s.art.regionalCapTriangles>0&&s.art.regionalGroomTriangles>0))throw Error('hair geometry absent');
  if(c.active.includes('upperActive')&&!(s.art.upperTriangles>0&&s.art.lowerTriangles>0))throw Error('garment geometry absent');
  if(c.active.includes('eyeOpticsActive')&&!(s.art.eyeTriangles>0))throw Error('eye geometry absent');
  for(const k of ['authoredError','regionalHairError','neckError','upperError','lowerError','tailoredError','eyeError'])if(s.art[k])throw Error(k+': '+s.art[k]);
  if(!Number.isFinite(s.position?.x)||!Number.isFinite(s.position?.z))throw Error('invalid position');
}
export function summarizeCase(rows,c,sha){
  if(rows.length!==6)throw Error('expected six samples');
  for(let i=0;i<rows.length;i++){const s=rows[i];if(s.phase!==(i<3?'idle':'walk'))throw Error('phase mismatch');validateSample(s,c,sha);}
  const dist=Math.hypot(rows[5].position.x-rows[2].position.x,rows[5].position.z-rows[2].position.z);
  if(dist<.2)throw Error('movement not demonstrated');
  const median=xs=>[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)];
  return {id:c.id,displacement:dist,phases:Object.fromEntries(['idle','walk'].map(phase=>{const a=rows.filter(s=>s.phase===phase);return [phase,{art:Object.fromEntries(fields.map(k=>[k,median(a.map(s=>s.art[k]))])),scene:Object.fromEntries(['drawCalls','triangles','geometries','textures'].map(k=>[k,median(a.map(s=>s.stats[k]))]))}]}))};
}
async function run(){
  const [url,sha,outArg]=process.argv.slice(2);
  if(!url||!/^[a-f0-9]{7,40}$/.test(sha??'')||!outArg)throw Error('usage: local URL SHA OUT_DIR');
  const base=new URL(url);
  if(!['127.0.0.1','localhost','[::1]'].includes(base.hostname)||base.protocol!=='http:'||base.username||base.password||base.search||base.hash)throw Error('local HTTP only');
  const out=resolve(outArg);await mkdir(out,{recursive:true});
  const report={sha,look,environment:'SwiftShader forced high path; diagnostic only; art.ms is EMA, not additive',status:'INCOMPLETE',cases:[],errors:[]};
  let browser;
  try{
    browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader-webgl','--ignore-gpu-blocklist']});
    for(const c of cases){
      const entry={id:c.id,flags:c.flags,rows:[],errors:[]};report.cases.push(entry);
      const ctx=await browser.newContext({viewport:{width:956,height:440},hasTouch:true,isMobile:true,serviceWorkers:'block'});
      try{
        await ctx.route('**/*',route=>{const u=new URL(route.request().url());return u.origin===base.origin||['data:','blob:','about:'].includes(u.protocol)?route.continue():route.abort();});
        if(typeof ctx.routeWebSocket!=='function')throw Error('websocket interception required');
        await ctx.routeWebSocket('**/*',ws=>ws.close({code:1000,reason:'offline hero diagnostic'}));
        const page=await ctx.newPage();page.on('pageerror',e=>entry.errors.push(String(e)));page.on('crash',()=>entry.errors.push('page crashed'));
        const target=new URL(base);for(const [k,v] of Object.entries({world:'2',gpu:'1',mem:'1',...c.flags}))target.searchParams.set(k,v);
        await page.goto(target.href,{waitUntil:'domcontentloaded',timeout:120000});
        await page.waitForFunction(()=>window.__tf?.buildSha&&window.__tf?.goCamp&&window.__tfLoad?.coreReady&&window.__tfHeroArt,null,{timeout:120000});
        if(await page.evaluate(()=>window.__tf.buildSha())!==sha)throw Error('served SHA mismatch');
        await page.evaluate(l=>{const t=window.__tf;const gate=document.getElementById('rotateGate');if(gate)gate.hidden=true;document.getElementById('hud')?.classList.remove('portrait-blocked');t.command({type:'setQuality',q:'high'});t.command({type:'setBatterySaver',on:false});t.command({type:'setHeroLook',look:l});t.command({type:'move',x:0,z:0,sprint:false});t.goCamp();},look);
        await page.waitForFunction(({active,legacy})=>{const t=window.__tf,a=window.__tfHeroArt;return t.state.player.id==='hero'&&t.state.quality==='high'&&!t.state.batterySaver&&t.state.heroLook.top==='long'&&(legacy?a.skipped==='flag':a.mounted>0)&&active.every(k=>a[k]>0);},{active:c.active,legacy:c.id==='legacy'},{timeout:90000});
        const dwell=()=>page.evaluate(()=>new Promise((resolve,reject)=>{let n=0,id=0;const timer=setTimeout(()=>{cancelAnimationFrame(id);reject(Error('frame dwell timeout'));},60000);function f(){if(++n>=24){clearTimeout(timer);resolve();}else id=requestAnimationFrame(f);}id=requestAnimationFrame(f);}));
        // Warm the EMA and settle async art first; no forced renderer calls.
        await dwell();await dwell();
        for(const phase of ['idle','walk']){
          await page.evaluate(walk=>window.__tf.command({type:'move',x:0,z:walk?0.65:0,sprint:false}),phase==='walk');
          for(let i=0;i<3;i++){
            await dwell();
            const sample=await page.evaluate(()=>{const t=window.__tf,p=t.state.player;return {sha:t.buildSha(),stats:t.stats(),art:JSON.parse(JSON.stringify(window.__tfHeroArt)),look:{...t.state.heroLook},player:p.id,saver:!!t.state.batterySaver,visible:document.visibilityState,position:{x:p.position.x,z:p.position.z},joints:t.joints('hero')};});
            validateSample(sample,c,sha);entry.rows.push({phase,...sample});if(entry.errors.length)throw Error('page error');
          }
          await page.screenshot({path:join(out,c.id+'-'+phase+'.png'),timeout:60000});
        }
        await page.evaluate(()=>window.__tf.command({type:'move',x:0,z:0,sprint:false}));
        entry.summary=summarizeCase(entry.rows,c,sha);
      } finally {await ctx.close();}
      await writeFile(join(out,'hero-cost.json'),JSON.stringify(report,null,2));
    }
    report.status='CAPTURE_COMPLETE';
  } catch(e){report.errors.push(String(e));process.exitCode=1;}
  finally{if(browser)await browser.close();await writeFile(join(out,'hero-cost.json'),JSON.stringify(report,null,2));}
}
if(process.argv[1]?.endsWith('agent03-hero-cost.mjs'))await run();
