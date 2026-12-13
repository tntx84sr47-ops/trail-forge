import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const [baseFile, candidateFile, threeDir, packageRoot, browserRoot, output] = process.argv.slice(2).map(p=>path.resolve(p));
const requirePW=createRequire(path.join(packageRoot,'package.json'));
const requireBrowser=createRequire(path.join(browserRoot,'package.json'));
const {chromium}=requirePW('playwright');
const bundled = requireBrowser('@sparticuz/chromium').default;
const digest = b => createHash('sha256').update(b).digest('hex');
const base = fs.readFileSync(baseFile); const candidate = fs.readFileSync(candidateFile);
assert.equal(digest(base),'786a01f59fe31a3b053bc1bbb8b574bfef54d24cabaa95ffa1f1b5620b1b2e56');
assert.equal(digest(candidate),'29e45c855c15c4b56cd038d6cdd045094613db56b41d554c2f327f44d6cfb247');
const original=JSON.parse(base), pbr=JSON.parse(candidate), restore=structuredClone(pbr);
for (const [i,m] of restore.materials.entries()) m.pbrMetallicRoughness=original.materials[i].pbrMetallicRoughness;
assert.deepEqual(restore,original);
const html = '<meta charset=utf-8><style>body{margin:0} canvas{display:block}</style><script type="importmap">{"imports":{"three":"/three/build/three.module.js"}}</script><script type="module" src="/review.js"></script>';
const code = `
import * as T from 'three';
import {GLTFLoader} from '/three/examples/jsm/loaders/GLTFLoader.js';
if (T.REVISION!=='187') throw Error('Unexpected Three '+T.REVISION);
const loader=new GLTFLoader();
const [base,pbr]=await Promise.all([loader.loadAsync('/base.gltf'),loader.loadAsync('/pbr.gltf')]);
const view=new T.WebGLRenderer({alpha:true,preserveDrawingBuffer:true,antialias:true});
view.setSize(1200,675,false); view.toneMapping=T.ACESFilmicToneMapping; view.toneMappingExposure=1.12; view.setClearColor(0,0);
view.shadowMap.enabled=true; view.shadowMap.type=T.PCFShadowMap; document.body.appendChild(view.domElement);
const scene=new T.Scene();
scene.add(new T.HemisphereLight(0xc5d6ee,0x99816c,1.65));
const sun=new T.DirectionalLight(0xffdbc2,3.55); sun.position.set(-14,13,-8); sun.target.position.set(12,0,12);
sun.castShadow=true; sun.shadow.mapSize.set(1024,1024);
Object.assign(sun.shadow.camera,{left:-24,right:24,top:24,bottom:-24,near:.1,far:95});
sun.shadow.normalBias=.02; scene.add(sun,sun.target);
const cams={
  overview:[(2*Math.atan(36/(2*40)/(1200/675))*180/Math.PI),[35,24,-15],[12,.45,12]],
  street:[(2*Math.atan(36/(2*32)/(1200/675))*180/Math.PI),[8.94,1.78,.65],[9.4,1.83,10.4]]
};
function inspect(asset){
 const found=[]; let tri=0; const mats=new Map();
 asset.updateMatrixWorld(true);
 asset.traverse(o=>{
   if (!o.isMesh) return;
   const g=o.geometry; tri+=(g.index?.count??g.attributes.position.count)/3;
   found.push([o.name,Array.from(o.matrixWorld.elements),Object.fromEntries(Object.entries(g.attributes).map(([k,a])=>[k,Array.from(a.array)])),g.index?Array.from(g.index.array):null]);
   const m=o.material; mats.set(m.name,[...m.color.toArray(),m.opacity,m.roughness,m.metalness]);
   o.castShadow=true; o.receiveShadow=true;
 });
 return {tri,found,materials:Object.fromEntries(mats)};
}
const a=inspect(base.scene), b=inspect(pbr.scene);
if(a.found.length!==16||b.found.length!==16||a.tri!==180||b.tri!==180||JSON.stringify(a.found)!==JSON.stringify(b.found)||Object.keys(b.materials).length!==11) throw Error('Loaded geometry/material count drift');
const gl=view.getContext();
const snapshots={};
let active;
window.draw=(camera,tag)=>{
 if(active)scene.remove(active); active=(tag==='base'?base:pbr).scene; scene.add(active);
 const [fov,pos,aim]=cams[camera]; const cam=new T.PerspectiveCamera(fov,1200/675,.1,150); cam.position.set(...pos); cam.lookAt(...aim);
 view.render(scene,cam);
 const pin=[...cam.matrixWorld.elements,...cam.projectionMatrix.elements];
 const pixels=new Uint8Array(1200*675*4); gl.readPixels(0,0,1200,675,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
 if(tag==='base'){snapshots[camera]={pin,pixels};return null;}
 const prev=snapshots[camera]; if(JSON.stringify(prev.pin)!==JSON.stringify(pin))throw Error('Camera parity');
 let dif=0, fg=0,changed=0,delta=0;
 for(let i=0;i<pixels.length;i+=4){
   const x=prev.pixels[i+3]>=128,y=pixels[i+3]>=128;
   if(x!==y)dif++;
   if(x&&y){fg++; const e=(Math.abs(pixels[i]-prev.pixels[i])+Math.abs(pixels[i+1]-prev.pixels[i+1])+Math.abs(pixels[i+2]-prev.pixels[i+2]))/3;delta+=e;if(e>=8)changed++;}
 }
 if(!fg||dif/fg>=.005||changed/fg<=.12)throw Error('Pixel gate '+JSON.stringify({camera,fg,dif,changed}));
 return {pin,foreground:fg,silhouetteMismatch:dif/fg,changedFraction:changed/fg,meanRgb:delta/fg};
};
window.review={revision:T.REVISION,webgl:gl.getParameter(gl.VERSION),renderer:gl.getParameter(gl.RENDERER),meshCount:b.found.length,triangles:b.tri,materials:b.materials};
`;
const server=createServer((req,res)=>{
 const u=new URL(req.url,'http://127.0.0.1').pathname;
 if(u==='/'){res.setHeader('Content-Type','text/html');res.end(html);}
 else if(u==='/review.js'){res.setHeader('Content-Type','text/javascript');res.end(code);}
 else if(u==='/base.gltf'||u==='/pbr.gltf'){res.setHeader('Content-Type','model/gltf+json');res.end(u==='/base.gltf'?base:candidate);}
 else if(u.startsWith('/three/')){const p=path.resolve(threeDir,u.slice(7));if(!p.startsWith(threeDir+path.sep)||!fs.existsSync(p)){res.writeHead(404).end();return;}res.setHeader('Content-Type','text/javascript');fs.createReadStream(p).pipe(res);}
 else res.writeHead(404).end();
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 fs.mkdirSync(output,{recursive:true});
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args,headless:true});
 const page=await browser.newPage({viewport:{width:1200,height:675},deviceScaleFactor:1});
 const errors=[];page.on('pageerror',e=>{errors.push(String(e)); console.error(e);});
 await page.goto('http://127.0.0.1:'+server.address().port); await page.waitForFunction(()=>window.review, {timeout:15000});
 const receipt=await page.evaluate(()=>window.review);receipt.cameras={}; receipt.files={};
 for(const m of pbr.materials){const got=receipt.materials[m.name];const p=m.pbrMetallicRoughness;[...p.baseColorFactor,p.roughnessFactor,p.metallicFactor].forEach((v,i)=>assert.ok(Math.abs(got[i]-v)<1e-6,m.name));}
 for(const camera of ['overview','street']){
   for(const tag of ['base','native-pbr']){
     const stats=await page.evaluate(([camera,tag])=>window.draw(camera,tag),[camera,tag]);
     if(stats)receipt.cameras[camera]=stats;
     const f=camera+'-'+tag+'.png';
     const png=await page.locator('canvas').screenshot({path:path.join(output,f),omitBackground:true});
     receipt.files[f]=digest(png);
   }
 }
 assert.deepEqual(errors,[]);
 receipt.sourceSha256=digest(base);receipt.candidateSha256=digest(candidate);receipt.chromium=browser.version();
 receipt.mode='private Three WebGL asset review; not an in-game frame or historical placement';
 fs.writeFileSync(path.join(output,'flor-three-receipt.json'),JSON.stringify(receipt,null,2)+'\n');
 console.log(JSON.stringify({revision:receipt.revision,webgl:receipt.webgl,cameras:receipt.cameras}));
} finally {if(browser)await browser.close(); server.close();}
