// Real WebGL shader smoke and matched PNG capture. Requires running client Vite server.
import puppeteer from 'puppeteer-core';
import sharp from 'sharp';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
const base=process.env.TF_URL||'http://127.0.0.1:4851/',out=process.env.MARINE_OUT||'artifacts/marine21',url=new URL('/src/labs/marine20.html',base).href;
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome-stable',headless:true,args:['--no-sandbox','--disable-dev-shm-usage',...(process.env.MARINE_SOFTWARE_GL==='1'?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:[])]});
const errors=[],results=[];let failure=null;
try{
 await mkdir(out,{recursive:true});const page=await browser.newPage();await page.setViewport({width:956,height:440,deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.goto(url,{waitUntil:'load',timeout:120000});await page.waitForFunction(()=>window.__marine21Report?.serial>0,{timeout:30000});
 async function capture(kind,angle,mode,wetness){
  const serial=await page.evaluate(()=>window.__marine21Report.serial);
  await page.evaluate(({kind,angle,mode,wetness})=>{for(const [id,value] of Object.entries({kind,angle,mode,wet:wetness})){const el=document.getElementById(id);el.value=String(value);}document.getElementById('mode').dispatchEvent(new Event('change'));},{kind,angle,mode,wetness});
  await page.waitForFunction(s=>window.__marine21Report?.serial>s,{timeout:30000},serial);
  const report=await page.evaluate(()=>window.__marine21Report);
  if(report.mode!==mode||report.kind!==kind||report.angle!==angle||report.wetness!==wetness||report.shaderErrors.length||report.glError||!report.calls||!report.triangles||errors.length)throw Error('render diagnostics '+JSON.stringify({report,errors}));
  const png=Buffer.from((await page.$eval('#canvas',c=>c.toDataURL('image/png'))).split(',')[1],'base64');
  const filename=[kind,angle,mode.replaceAll(' ','-'),wetness].join('-')+'.png';await writeFile(join(out,filename),png);
  const raw=await sharp(png).removeAlpha().raw().toBuffer({resolveWithObject:true});results.push({...report,filename});
  return raw;
 }
 function diff(a,b){if(a.info.width!==b.info.width||a.info.height!==b.info.height||a.info.channels!==b.info.channels)throw Error('unmatched image dimensions');let changed=0,sum=0;for(let i=0;i<a.data.length;i++){let d=Math.abs(a.data[i]-b.data[i]);sum+=d;if(d>0)changed++;}return {changedChannels:changed,meanAbsChannelDelta:sum/a.data.length};}
 for(const kind of ['rowboat','ferry'])for(const angle of ['quarter','deck','side']){
  const flat=await capture(kind,angle,'flat',0),oak=await capture(kind,angle,'oak PBR',0),dry=await capture(kind,angle,'wet wood + iron',0),wet=await capture(kind,angle,'wet wood + iron',100);
  const comparisons={kind,angle,flatOak:diff(flat,oak),oakIron:diff(oak,dry),dryWet:diff(dry,wet)};
  results.push(comparisons);
  if(!comparisons.flatOak.changedChannels||!comparisons.oakIron.changedChannels)throw Error('material variant produced identical pixels '+JSON.stringify(comparisons));
  // Deck view may obscure wet hull; require an actual dry/wet pixel change in side view only.
  if(angle==='side'&&!comparisons.dryWet.changedChannels)throw Error('wetness inactive '+kind);
 }
}catch(e){failure=String(e);process.exitCode=1;}
finally{await browser.close();await mkdir(out,{recursive:true});await writeFile(join(out,'report.json'),JSON.stringify({url,softwareGL:process.env.MARINE_SOFTWARE_GL==='1',ok:!failure&&!errors.length,failure,errors,results},null,2));if(errors.length)process.exitCode=1;}
console.log('MARINE-21',failure||'capture completed',out);
