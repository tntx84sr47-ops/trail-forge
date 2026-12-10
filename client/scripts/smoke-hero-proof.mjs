import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import {mkdir} from 'node:fs/promises';
const url=new URL(process.env.TF_URL||'http://127.0.0.1:4851/');
url.searchParams.set('heroproof','1');
const out=process.env.TF_HERO_PROOF_OUT||'artifacts/hero-proof';
await mkdir(out,{recursive:true});
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome-stable',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 await page.setViewport({width:844,height:390,deviceScaleFactor:3});
 await page.goto(url.href,{waitUntil:'load',timeout:120000});
 await page.waitForSelector('#hero-proof-canvas',{timeout:30000});
 const click=async label=>page.evaluate(label=>{const x=[...document.querySelectorAll('#hero-proof-lab button')].find(e=>e.textContent===label);if(!x||x.disabled)throw Error('Unavailable button '+label);x.click();},label);
 const select=async(value,text)=>page.evaluate(({value,text})=>{const x=[...document.querySelectorAll('#hero-proof-lab select')].find(e=>[...e.options].some(o=>o.value===value&&o.textContent===text));if(!x||x.disabled)throw Error('Unavailable select '+text);x.value=value;x.dispatchEvent(new Event('change',{bubbles:true}));},{value,text});
 const read=()=>page.evaluate(()=>{const root=document.querySelector('#hero-proof-lab'),c=document.querySelector('#hero-proof-canvas');return {rendered:Number(root.dataset.rendered),skipped:Number(root.dataset.skipped||0),ready:root.dataset.proofReady,kind:root.dataset.proofKind,width:c.width,height:c.height,cssWidth:c.clientWidth,cssHeight:c.clientHeight};});
 const stable=async(previous=0)=>{
  await page.waitForFunction(n=>{const r=document.querySelector('#hero-proof-lab');return r?.dataset.proofReady==='true'&&Number(r.dataset.rendered)>n;},{timeout:30000},previous);
  // A ResizeObserver may invalidate after an otherwise successful frame. Wait
  // for the final ready frame to survive multiple RAF cache hits.
  for(let attempt=0;attempt<6;attempt++){
   const before=await read();
   await page.waitForFunction(n=>{const r=document.querySelector('#hero-proof-lab');return r?.dataset.proofReady==='true'&&Number(r.dataset.skipped||0)>n+10;},{timeout:15000},before.skipped);
   const after=await read();
   if(after.ready==='true'&&before.rendered===after.rendered&&before.width===after.width&&before.height===after.height)return after;
  }
  throw Error('Frozen proof failed to stabilize');
 };
 await click('Details');
 await select('idle','Idle / posture review');
 await click('Art pilot: enable all');
 await click('Details');
 await page.waitForFunction(()=>document.querySelector('#hero-proof-status')?.textContent?.includes('Atlas ready'),{timeout:30000});
 await page.waitForFunction(()=>Number(document.querySelector('#hero-proof-lab')?.dataset.idleGate)>.9,{timeout:10000});
 await select('combined','Proof: combined');
 await click('A/B: off');
 const a=await stable();
 const budget=()=>page.evaluate(()=>JSON.parse(document.querySelector('#hero-proof-lab').dataset.budget));
 assert.equal(await page.evaluate(()=>document.querySelector('#hero-proof-lab').dataset.clearingAllocated),'false');
 const plainBudget=await budget();assert.equal(plainBudget.shadowSize,1024);
 assert.equal(a.kind,'combined');assert.ok(a.cssHeight>150&&a.width<=2*a.cssWidth+1);
 await page.waitForFunction(n=>Number(document.querySelector('#hero-proof-lab')?.dataset.skipped)>n+10,{timeout:10000},a.skipped);
 const b=await read();assert.equal(a.rendered,b.rendered);assert.equal(b.ready,'true');
 await page.screenshot({path:out+'/landscape.png'});
 await click('Turn');
 const c=await stable(b.rendered);
 await page.setViewport({width:390,height:844,deviceScaleFactor:3});
 const d=await stable(c.rendered);assert.equal(d.ready,'true');assert.ok(d.cssHeight>300&&d.width<=2*d.cssWidth+1);
 await page.screenshot({path:out+'/portrait.png'});
 await click('A/B: on');
 await page.waitForFunction(()=>document.querySelector('#hero-proof-lab')?.dataset.proofReady==='false',{timeout:10000});
 await page.setViewport({width:844,height:390,deviceScaleFactor:3});
 await select('waist','Proof: waist');await click('A/B: off');
 const waist=await stable();assert.equal(waist.kind,'waist');assert.equal(waist.ready,'true');
 await page.screenshot({path:out+'/waist-comparison.png'});
 await click('A/B: on');await select('neck','Proof: neck');await click('A/B: off');
 const neck=await stable();assert.equal(neck.kind,'neck');assert.equal(neck.ready,'true');
 await page.screenshot({path:out+'/neck-comparison.png'});
 await click('A/B: on');await select('neckNormals','Proof: neckNormals');await click('A/B: off');
 const neckNormals=await stable();assert.equal(neckNormals.kind,'neckNormals');assert.equal(neckNormals.ready,'true');
 await page.screenshot({path:out+'/neck-normal-comparison.png'});
 await click('A/B: on');await select('neckColor','Proof: neckColor');await click('A/B: off');
 const neckColor=await stable();assert.equal(neckColor.ready,'true');assert.equal(neckColor.kind,'neckColor');
 await page.screenshot({path:out+'/neck-color-comparison.png'});
 await click('A/B: on');await select('neckShape','Proof: neckShape');await click('A/B: off');
 const neckShape=await stable();assert.equal(neckShape.kind,'neckShape');assert.equal(neckShape.ready,'true');
 const neckShapeMetrics=await page.evaluate(()=>JSON.parse(document.querySelector('#hero-proof-lab').dataset.neckShape));assert.ok(neckShapeMetrics.strength>0&&neckShapeMetrics.strength<=1);
 await page.screenshot({path:out+'/neck-shape-comparison.png'});
 await click('Turn');await stable(neckShape.rendered);await page.screenshot({path:out+'/neck-shape-side.png'});
 await click('A/B: on');await select('shoulders','Proof: shoulders');await click('A/B: off');
 const shoulders=await stable();assert.equal(shoulders.kind,'shoulders');assert.equal(shoulders.ready,'true');
 await page.screenshot({path:out+'/shoulder-comparison.png'});
 await click('A/B: on');await select('textiles','Proof: textiles');await click('A/B: off');
 const textiles=await stable();assert.equal(textiles.kind,'textiles');assert.equal(textiles.ready,'true');
 await page.screenshot({path:out+'/textile-comparison.png'});
 await click('A/B: on');await select('construction','Proof: construction');await click('A/B: off');
 const construction=await stable();assert.equal(construction.kind,'construction');assert.equal(construction.ready,'true');
 await page.screenshot({path:out+'/construction-comparison.png'});
 await click('A/B: on');await select('shirtPattern','Proof: shirtPattern');await click('A/B: off');
 const shirtPattern=await stable();assert.equal(shirtPattern.ready,'true');
 const patternMetrics=await page.evaluate(()=>JSON.parse(document.querySelector('#hero-proof-lab').dataset.shirtPattern));
 assert.equal(patternMetrics.points,patternMetrics.expected);assert.ok(patternMetrics.triangles>300);
 await page.screenshot({path:out+'/shirt-pattern-comparison.png'});
 await click('A/B: on');await select('upperGarment','Proof: upperGarment');await click('A/B: off');
 const upperShirt=await stable();assert.equal(upperShirt.ready,'true');assert.equal(upperShirt.kind,'upperGarment');
 const upperMetrics=await page.evaluate(()=>JSON.parse(document.querySelector('#hero-proof-lab').dataset.upperGarment));
 assert.equal(upperMetrics.visible,true);assert.equal(upperMetrics.vertices,1431);assert.equal(upperMetrics.triangles,2616);assert.equal(upperMetrics.bones,5);
 await page.screenshot({path:out+'/upper-shirt-idle.png'});
 await click('A/B: on');await select('upperFinish','Proof: upperFinish');await click('A/B: off');
 const upperFinish=await stable();assert.equal(upperFinish.ready,'true');assert.equal(upperFinish.kind,'upperFinish');
 const finishMetrics=await page.evaluate(()=>JSON.parse(document.querySelector('#hero-proof-lab').dataset.upperGarment));
 assert.ok(finishMetrics.visible&&finishMetrics.finished&&finishMetrics.vertices===2142&&finishMetrics.triangles===3164&&finishMetrics.patternVertices===651&&finishMetrics.collarVertices===60);
 await page.screenshot({path:out+'/upper-finish-idle.png'});
 await click('A/B: on');await select('trouserFit','Proof: trouserFit');await click('A/B: off');
 const trouserFit=await stable();assert.equal(trouserFit.ready,'true');assert.equal(trouserFit.kind,'trouserFit');
 const trouserMetrics=await page.evaluate(()=>JSON.parse(document.querySelector('#hero-proof-lab').dataset.trousers));
 assert.deepEqual(trouserMetrics,{vertices:1202,triangles:2060,waist:38,visible:true});
 await page.screenshot({path:out+'/trouser-fit-comparison.png'});
 await click('A/B: on');await select('locomotion','Start / walk / run / stop');
 await page.waitForFunction(()=>Number(document.querySelector('#hero-proof-lab')?.dataset.foldAmount)>.35,{timeout:60000});
 await select('folds','Proof: folds');await click('A/B: off');
 const folds=await stable();assert.equal(folds.kind,'folds');assert.equal(folds.ready,'true');
 await page.screenshot({path:out+'/joint-fold-comparison.png'});
 await click('A/B: on');await select('shoulderAnchor','Proof: shoulderAnchor');await click('A/B: off');
 const shoulderAnchor=await stable();assert.equal(shoulderAnchor.ready,'true');assert.equal(shoulderAnchor.kind,'shoulderAnchor');
 await page.screenshot({path:out+'/shoulder-anchor-comparison.png'});
 await click('A/B: on');await select('upperGarment','Proof: upperGarment');await click('A/B: off');
 const upperMotion=await stable();assert.equal(upperMotion.ready,'true');
 await page.screenshot({path:out+'/upper-shirt-motion.png'});
 await click('A/B: on');await select('upperFinish','Proof: upperFinish');await click('A/B: off');
 const finishMotion=await stable();assert.equal(finishMotion.ready,'true');
 await page.screenshot({path:out+'/upper-finish-motion.png'});
 await click('A/B: on');await select('upperCuffs','Proof: upperCuffs');await click('A/B: off');
 const upperCuffs=await stable();assert.equal(upperCuffs.ready,'true');assert.equal(upperCuffs.kind,'upperCuffs');
 const cuffMetrics=await page.evaluate(()=>JSON.parse(document.querySelector('#hero-proof-lab').dataset.upperGarment));
 assert.ok(cuffMetrics.visible&&cuffMetrics.finished&&cuffMetrics.cuffs&&cuffMetrics.cuffTriangles===672&&cuffMetrics.vertices===2412&&cuffMetrics.triangles===3688);
 await page.screenshot({path:out+'/upper-cuffs-motion.png'});
 await click('A/B: on');
 await select('clavicle','Proof: clavicle');
 await page.waitForFunction(()=>JSON.parse(document.querySelector('#hero-proof-lab').dataset.clavicle).potential>.015,{timeout:60000});
 await click('A/B: off');const clavicle=await stable();assert.equal(clavicle.kind,'clavicle');assert.equal(clavicle.ready,'true');
 const clavicleMetrics=await page.evaluate(()=>JSON.parse(document.querySelector('#hero-proof-lab').dataset.clavicle));assert.ok(clavicleMetrics.enabled&&Math.max(...clavicleMetrics.weights)>.005);
 await page.screenshot({path:out+'/clavicle-comparison.png'});
 await click('A/B: on');await select('posture','Proof: posture');
 await page.waitForFunction(()=>Math.abs(JSON.parse(document.querySelector('#hero-proof-lab').dataset.posture).amount)>.10,{timeout:60000});
 await click('A/B: off');const posture=await stable();assert.equal(posture.kind,'posture');assert.equal(posture.ready,'true');
 const postureMetrics=await page.evaluate(()=>JSON.parse(document.querySelector('#hero-proof-lab').dataset.posture));assert.ok(postureMetrics.enabled&&Math.abs(postureMetrics.amount)>.05);
 await page.screenshot({path:out+'/posture-comparison.png'});
 await click('A/B: on');await select('trouserFit','Proof: trouserFit');await click('A/B: off');
 const trouserMotion=await stable();assert.equal(trouserMotion.ready,'true');
 await page.screenshot({path:out+'/trouser-motion-comparison.png'});
 await click('A/B: on');await select('trouserDQS','Proof: trouserDQS');await click('A/B: off');
 const trouserDQS=await stable();assert.equal(trouserDQS.ready,'true');assert.equal(trouserDQS.kind,'trouserDQS');
 const deformation=()=>page.evaluate(()=>JSON.parse(document.querySelector('#hero-proof-lab').dataset.trouserDeformation));
 const dqsMetrics=await deformation();assert.ok(dqsMetrics.correction&&dqsMetrics.rigid&&dqsMetrics.allocated&&dqsMetrics.updates>0&&dqsMetrics.ankleFit&&dqsMetrics.bones===7);
 await page.screenshot({path:out+'/trouser-dqs-comparison.png'});
 await stable();assert.equal((await deformation()).updates,dqsMetrics.updates);
 await click('A/B: on');await select('idle','Idle / posture review');
 await page.waitForFunction(()=>Number(document.querySelector('#hero-proof-lab')?.dataset.idleGate)>.9,{timeout:30000});
 await select('boots','Proof: boots');await click('A/B: off');
 const boots=await stable();assert.equal(boots.kind,'boots');assert.equal(boots.ready,'true');
 await page.screenshot({path:out+'/boot-comparison.png'});
 await click('Turn');const bootsSide=await stable(boots.rendered);
 await page.screenshot({path:out+'/boot-side-comparison.png'});
 await click('A/B: on');await select('bootFinish','Proof: bootFinish');await click('A/B: off');
 const leather=await stable();assert.equal(leather.ready,'true');assert.equal(leather.kind,'bootFinish');
 await page.screenshot({path:out+'/boot-leather-comparison.png'});
 await click('A/B: on');await select('cuffFit','Proof: cuffFit');await click('A/B: off');
 const cuffFit=await stable();assert.equal(cuffFit.ready,'true');assert.equal(cuffFit.kind,'cuffFit');
 await page.screenshot({path:out+'/cuff-ankle-comparison.png'});
 await click('A/B: on');await select('handFinish','Proof: handFinish');await click('A/B: off');
 const handOpen=await stable();assert.equal(handOpen.ready,'true');
 await page.screenshot({path:out+'/hand-open-comparison.png'});
 await click('A/B: on');await select('handTopology','Proof: handTopology');await click('A/B: off');
 const connectedOpen=await stable();assert.equal(connectedOpen.ready,'true');assert.equal(connectedOpen.kind,'handTopology');
 const handMetrics=()=>page.evaluate(()=>JSON.parse(document.querySelector('#hero-proof-lab').dataset.hands));
 const connectedMetrics=await handMetrics();assert.equal(connectedMetrics.length,2);
 for(const h of connectedMetrics)assert.deepEqual(h,{connected:true,allocated:true,vertices:786,triangles:1568,bones:16});
 await page.screenshot({path:out+'/connected-hand-open.png'});
 await click('A/B: on');await click('Grip: open');
 await new Promise(r=>setTimeout(r,900));
 await select('handFinish','Proof: handFinish');await click('A/B: off');
 const handClosed=await stable();assert.equal(handClosed.ready,'true');
 await page.screenshot({path:out+'/hand-grip-comparison.png'});
 await click('A/B: on');await select('handTopology','Proof: handTopology');await click('A/B: off');
 const connectedGrip=await stable();assert.equal(connectedGrip.ready,'true');
 await page.screenshot({path:out+'/connected-hand-grip.png'});
 await click('A/B: on');
 await click('Grip: closed');
 const limbMetrics=await page.evaluate(()=>JSON.parse(document.querySelector('#hero-proof-lab').dataset.limbSync));assert.equal(limbMetrics.visible,4);assert.equal(limbMetrics.total,6);
 const ages=[];
 for(const [value,label,age] of [['1','Start L1 · age 14','14.0'],['42','Peak L42.0','42.0']]){
  await select(value,label);
  await page.waitForFunction(a=>document.querySelector('#hero-proof-lab')?.dataset.visualAge===a&&document.querySelector('#hero-proof-status')?.textContent?.includes('Atlas ready'),{timeout:30000},age);
  await select('proportions','Proof: proportions');await click('A/B: off');
  const p=await stable();assert.equal(p.kind,'proportions');assert.equal(p.ready,'true');
  await page.screenshot({path:out+'/age-'+age+'-comparison.png'});ages.push({age,...p});
  await click('A/B: on');
 }
 await select('-1','Matched adult A/B · age 25');
 await page.waitForFunction(()=>document.querySelector('#hero-proof-lab')?.dataset.visualAge==='25.0'&&document.querySelector('#hero-proof-status')?.textContent?.includes('Atlas ready'),{timeout:30000});
 await select('combined','Proof: combined');await click('A/B: off');
 let previous=await stable();const lights=[];
 for(const key of ['morning','noon','sunset','overcast']){
  await select(key,'Light: '+key);
  const l=await stable(previous.rendered);assert.equal(l.kind,'combined');assert.equal(l.ready,'true');
  assert.equal(await page.evaluate(()=>document.querySelector('#hero-proof-lab').dataset.lighting),key);
  await page.screenshot({path:out+'/light-'+key+'.png'});lights.push({key,...l});previous=l;
 }
 const contexts=[];
 await select('clearing','Scene: clearing');previous=await stable(previous.rendered);
 for(const key of ['morning','noon','sunset','overcast']){
  await select(key,'Light: '+key);const c=await stable(previous.rendered);
  assert.equal(await page.evaluate(()=>document.querySelector('#hero-proof-lab').dataset.environment),'clearing');
  await page.screenshot({path:out+'/clearing-'+key+'.png'});contexts.push({key,...c});previous=c;
 }
 assert.equal(await page.evaluate(()=>document.querySelector('#hero-proof-lab').dataset.clearingAllocated),'true');
 await select('noon','Light: noon');previous=await stable(previous.rendered);
 const profiles=[];for(const p of ['balanced','economy','native','balanced']){
  await select(p,'Pixels: '+p);previous=await stable(previous.rendered);const b=await budget();assert.equal(b.shadowSize,p==='economy'?512:1024);assert.equal(b.pixels,previous.width*previous.height);assert.ok(b.calls>0&&b.triangles>0&&b.textures>0&&b.geometries>0);profiles.push({profile:p,...b});
 }
 assert.ok(profiles[1].pixels<profiles[0].pixels&&profiles[2].pixels>profiles[0].pixels);
 await select('plain','Scene: plain');previous=await stable(previous.rendered);
 await select('studio','Light: studio');await stable(previous.rendered);await click('A/B: on');
 const cumulative=[];
 for(const [value,label,age] of [['1','Start L1 · age 14','14.0'],['-1','Matched adult A/B · age 25','25.0'],['42','Peak L42.0','42.0']]){
  await select(value,label);
  await page.waitForFunction(a=>document.querySelector('#hero-proof-lab')?.dataset.visualAge===a&&document.querySelector('#hero-proof-status')?.textContent?.includes('Atlas ready'),{timeout:30000},age);
  await select('Full body','Full body');await select('combined','Proof: combined');await click('A/B: off');
  const p=await stable();assert.equal(p.kind,'combined');assert.equal(p.ready,'true');
  const evidence=await page.evaluate(()=>{
   const root=document.querySelector('#hero-proof-lab'),canvas=document.querySelector('#hero-proof-canvas'),copy=document.createElement('canvas');
   copy.width=canvas.width;copy.height=canvas.height;const ctx=copy.getContext('2d');ctx.drawImage(canvas,0,0);
   const data=ctx.getImageData(0,0,copy.width,copy.height).data,half=Math.floor(copy.width/2),right=copy.width-half;
   let changed=0,compared=0,sum=0;
   for(let y=0;y<copy.height;y+=3)for(let x=2;x<half-2;x+=3){const a=(y*copy.width+x)*4,b=(y*copy.width+x+right)*4,d=Math.abs(data[a]-data[b])+Math.abs(data[a+1]-data[b+1])+Math.abs(data[a+2]-data[b+2]);if(d>24)changed++;sum+=d;compared++;}
   return {changed,compared,meanRGBDelta:sum/(3*compared),sides:JSON.parse(root.dataset.proofSides)};
  });
  assert.ok(evidence.changed>0&&evidence.compared>100);assert.ok(evidence.sides.left.calls>0&&evidence.sides.right.calls>0);
  assert.ok(evidence.sides.left.triangles!==evidence.sides.right.triangles);
  await page.screenshot({path:out+'/all-layers-age-'+age+'.png'});cumulative.push({age,...p,...evidence});
  await click('A/B: on');
 }
 await select('-1','Matched adult A/B · age 25');
 await page.waitForFunction(()=>document.querySelector('#hero-proof-lab')?.dataset.visualAge==='25.0'&&document.querySelector('#hero-proof-status')?.textContent?.includes('Atlas ready'),{timeout:30000});
 await select('Full body','Full body');await select('combined','Proof: combined');await select('front','Angle: front');await click('A/B: off');
 const views=[];let frameView=await stable();
 for(const key of ['front','quarter','side','back']){
  if(key!=='front'){await select(key,'Angle: '+key);frameView=await stable(frameView.rendered);}
  assert.equal(await page.evaluate(()=>document.querySelector('#hero-proof-lab').dataset.reviewAngle),key);
  await page.screenshot({path:out+'/inspection-'+key+'.png'});views.push({key,...frameView});
 }
 await click('A/B: on');
 const fullCandidates=[];
 for(const [value,label,age] of [['1','Start L1 · age 14','14.0'],['-1','Matched adult A/B · age 25','25.0'],['42','Peak L42.0','42.0']]){
  await select(value,label);
  await page.waitForFunction(a=>document.querySelector('#hero-proof-lab')?.dataset.visualAge===a&&document.querySelector('#hero-proof-status')?.textContent?.includes('Atlas ready'),{timeout:30000},age);
  await select('Full body','Full body');await select('quarter','Angle: quarter');await select('fullCandidate','Proof: fullCandidate');await click('A/B: off');
  const p=await stable();assert.equal(p.kind,'fullCandidate');assert.equal(p.ready,'true');
  const metrics=await page.evaluate(()=>{
   const d=document.querySelector('#hero-proof-lab').dataset;
   return {baseline:JSON.parse(d.baselineChecks),candidate:JSON.parse(d.candidateChecks),sides:JSON.parse(d.proofSides),hands:JSON.parse(d.hands),trousers:JSON.parse(d.trousers),neck:JSON.parse(d.neckShape),dqs:JSON.parse(d.trouserDeformation)};
  });
  assert.equal(Object.keys(metrics.baseline).length,6);assert.equal(Object.keys(metrics.candidate).length,6);assert.ok(Object.values(metrics.baseline).every(Boolean)&&Object.values(metrics.candidate).every(Boolean));
  assert.ok(metrics.hands.every(h=>h.connected&&h.bones===16)&&metrics.trousers.visible&&metrics.dqs.rigid&&metrics.dqs.correction&&metrics.neck.strength>0);
  assert.ok(metrics.sides.left.triangles!==metrics.sides.right.triangles);
  await page.screenshot({path:out+'/full-candidate-age-'+age+'.png'});fullCandidates.push({age,...p,...metrics});
  await click('A/B: on');
  await page.waitForFunction(()=>{const d=document.querySelector('#hero-proof-lab').dataset;return JSON.parse(d.hands).every(h=>!h.connected)&&!JSON.parse(d.trousers).visible&&!JSON.parse(d.trouserDeformation).correction;},{timeout:15000});
 }
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({landscape:a,cached:b,turned:c,portrait:d,waist,neck,shoulders,textiles,construction,folds,boots,bootsSide,ages,lights,contexts,plainBudget,profiles,cumulative,views,neckNormals,neckColor,neckShape,neckShapeMetrics,shirtPattern,patternMetrics,upperShirt,upperMetrics,upperMotion,upperFinish,finishMetrics,finishMotion,upperCuffs,cuffMetrics,shoulderAnchor,clavicle,clavicleMetrics,posture,postureMetrics,trouserFit,trouserMetrics,trouserMotion,trouserDQS,dqsMetrics,leather,cuffFit,handOpen,handClosed,connectedOpen,connectedGrip,connectedMetrics,limbMetrics,fullCandidates,errors},null,2));
}finally{await browser.close();}
