import * as T from 'three';
import {readFileSync,writeFileSync,unlinkSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {t as createGame,Ln as createHeightContext} from './compiled/create-game-BSKN8Lva.js';
import {fx} from './client/src/render/fx.ts';
import {createSky as baseline,SKY_GLSL} from './client/src/render/sky.ts';
import {createSky as candidate} from './client/src/render/sky-candidate.ts';
const git=s=>createHash('sha1').update(`blob ${Buffer.byteLength(s)}\0`).update(s).digest('hex');
const terrain=readFileSync('client/src/render/terrain.ts','utf8');
assert.equal(git(terrain),'87d5f791a9deac39624923a4d8f2c0a3cb6dd9e8');
const chunk=terrain.slice(terrain.indexOf('const WATER_VERT'),terrain.indexOf('export function createGrass'));
const modulePath='./water-extracted.ts';
writeFileSync(modulePath,`import * as THREE from 'three';\nimport {fx} from './client/src/render/fx.ts';\nimport {SKY_GLSL} from './client/src/render/sky.ts';\nimport {Ln as createHeightContext} from './compiled/create-game-BSKN8Lva.js';\nimport {LAKE_LEAVES,lakeDriftDir} from './shared/world/lake-leaves.ts';\n`+chunk,{flag:'wx'});
let clock=1000;Object.defineProperty(globalThis,'performance',{value:{now:()=>clock},configurable:true});
const variants={baseline,candidate},totals={},worlds=[];const keys=['topColor','midColor','bottomColor','sunDir','sunColor','offset','exponent','glow','panoOn','wNight','wDawn','wDay','wSunset','wStorm','offDawn','offSunset','offOther','texNight','texDawn','texDay','texSunset','texStorm'];
const hash=b=>createHash('sha256').update(b).digest('hex');
try{
 const {createWater}=await import(modulePath);
 for(const [name,create] of Object.entries(variants)){
  const t={cases:0,linked:0,direction:0,glint:0,finite:0,worlds:0,rebuild:0,fallback:0,maxGlintError:0};
  for(const worldV of [1,2])for(const mapId of ['moontrail','florida'])for(const seed of [42,43]){
   const g=createGame({seed,mapId,worldV});assert.equal(g.state.worldV,worldV);assert.equal(g.state.mapId,mapId);
   const s=new T.Scene(),sky=create(s),water=createWater(g,sky),mesh=water.getObjectByName('water-surface'),u=mesh.material.uniforms;
   assert.equal(mesh.position.y,g.waterLevel);assert.ok(mesh.material.fragmentShader.includes(SKY_GLSL));
   const depth=u.uDepth.value.image.data;const depthHash=hash(depth);assert.equal(depth.length,160*160*4);
   assert.ok(depth.some((v,i)=>i%4===0&&v>0));
   const ref=worlds.find(w=>w.seed===seed&&w.worldV===worldV&&w.mapId===mapId);if(ref)assert.equal(ref.depthHash,depthHash);else worlds.push({worldV,mapId,seed,depthHash,waterLevel:g.waterLevel});
   t.worlds++;
   for(let i=0;i<48;i++)for(const q of ['low','medium','high','ultra'])for(const weather of ['clear','rain','storm','fog'])for(const p of [[0,0,0],[250,75,-430]]){
    clock+=1000/60;const cam=new T.Vector3(g.state.lake.x+p[0],g.waterLevel+p[1]+5,g.state.lake.z+p[2]);sky.update(i/48,cam,q,weather);fx.time.value=clock/1000;fx.day.value=i/48;fx.rain.value=weather==='rain'?1:0;fx.waterQ.value=q==='low'?0:2;
    const light=sky.sun.position.clone().sub(sky.sunTarget.position).normalize(),disc=sky.celestial.clone().sub(cam).normalize();const d=u.sunDir.value;
    const cos=Math.max(0,Math.min(1,d.dot(disc)));const glint=Math.pow(cos,380)+.15*Math.pow(cos,40);const error=Math.abs(1.15-glint);
    t.cases++;t.linked+=Number(keys.every(k=>u[k]===sky.uniforms[k])&&u.uTime===fx.time&&u.uDay===fx.day&&u.uRain===fx.rain&&u.uQ===fx.waterQ&&u.uFlash===fx.flash);t.direction+=Number(d.distanceTo(light)<1e-6);t.glint+=Number(error<1e-6);t.finite+=Number([d.x,d.y,d.z,glint,u.uDay.value,u.uTime.value].every(Number.isFinite));t.maxGlintError=Math.max(t.maxGlintError,error);
   }
   const rebuilt=createWater(g,sky),ru=rebuilt.getObjectByName('water-surface').material.uniforms;assert.equal(hash(ru.uDepth.value.image.data),depthHash);t.rebuild+=Number(keys.every(k=>ru[k]===sky.uniforms[k]));
   const fallback=createWater(g),fu=fallback.getObjectByName('water-surface').material.uniforms;t.fallback+=Number(fu.sunDir!==sky.uniforms.sunDir&&fu.sunDir.value.equals(new T.Vector3(0,1,0))&&fu.panoOn.value===0);
   for(const group of [water,rebuilt,fallback])group.traverse(o=>{if(o.isMesh){o.material.uniforms?.uDepth?.value.dispose();o.geometry.dispose();o.material.dispose()}});
  } totals[name]=t;
 }
 console.log(JSON.stringify({three:T.REVISION,waterSourceSectionSha256:hash(chunk),worlds,totals},null,2));const c=totals.candidate;if(c.cases!==c.linked||c.cases!==c.direction||c.cases!==c.glint||c.cases!==c.finite||c.worlds!==c.rebuild||c.worlds!==c.fallback)process.exitCode=1;
}finally{unlinkSync(modulePath)}
