import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {u as defaultLook} from './hero-look-9K5axeiv.js';
import {r as tier} from './art-lite-CQllkw0h.js';
const paths=['hero-adult-BPPk0xlL.js','hero-art-live-CtsxT6ax.js'];
const orig=paths.map(p=>fs.readFileSync(p,'utf8'));
function replace(s,a,b){assert.equal(s.split(a).length,2);const n=s.replace(a,b);assert.equal(n.replace(b,a),s);return n;}
const adult=replace(orig[0],'let J=new a;J.position.set','let J=new a;J.name=`hero-tool-right`;J.position.set');
let art=replace(orig[1],'for(let n of l)n.update(e,a,t);','for(let j=0;j<l.length;j++)l[j].update(e,typeof a===`number`?a:a[j]??0,t);');
art=replace(art,'r&&(n.sec=new x({bag:r}));','r&&(n.sec=new x({bag:r}));n.gripL=e.root.getObjectByName(`offhand`),n.gripR=e.root.getObjectByName(`hero-tool-right`);');
art=replace(art,'n.body?.update(c,a,o,s/c,e.poser?.phase??0,0)','n.body?.update(c,a,o,s/c,e.poser?.phase??0,[n.gripL?.children.length?.valueOf()?1:0,n.gripR?.children.length?.valueOf()?1:0])');
fs.writeFileSync('w208-adult-grip.mjs',adult);fs.writeFileSync('w208-art-grip.mjs',art);
const modes=[['baseline',await import('./'+paths[0]),await import('./'+paths[1])],['candidate',await import('./w208-adult-grip.mjs'),await import('./w208-art-grip.mjs')]];
const rows=[];
for(const [mode,base,live] of modes)for(const lite of [false,true])for(const [name,delta] of [['default',{}],['female-vest',{gender:'female',top:'vest'}],['long',{top:'long'}]]){
 tier(lite);const look={...defaultLook(),...delta},h=live.t(base.t(look),look);assert.ok(h.root.userData.heroArt?.body);
 const step=(anim='idle')=>{for(let i=0;i<120;i++){h.setAnim(anim);h.update(1/60);live.r(h,1/60)}};
 const sample=()=>['l','r'].map(side=>{const p=h.root.getObjectByName('gear-glove-'+side).parent;const hand=p.getObjectByName('art-hero-hand');assert.equal(hand.skeleton.bones.length,16);const names=[];p.traverse(m=>{if(m.name.startsWith('tool:'))names.push(m.name)});return {side,bones:hand.skeleton.bones.slice(1,4).map(b=>b.rotation.x),tools:names}});
 step();const idle=sample();let states=[];
 for(const [right,left,anim] of [['axe',null,'swing_axe'],[null,'lantern','idle'],['pick','lantern','idle'],[null,null,'idle']]){h.holdTool(right);h.holdOffhand(left);step(anim);const actual=sample();assert.deepEqual(actual.map(a=>a.tools),[left?['tool:'+left]:[],right?['tool:'+right]:[]]);let deltas=actual.map((a,i)=>Math.abs(a.bones[0]-idle[i].bones[0]));const expected=mode==='candidate'?[!!left,!!right]:[false,false];for(let i=0;i<2;i++)assert.ok(expected[i]?deltas[i]>.99:deltas[i]<1e-6,JSON.stringify({mode,lite,name,right,left,deltas}));states.push({right,left,anim,actual,deltas});}
 live.n(h);base.n(h);rows.push({mode,lite,name,states});
}
for(let i=0;i<2;i++)assert.equal(fs.readFileSync(paths[i],'utf8'),orig[i]);const hash=s=>createHash('sha256').update(s).digest('hex');console.log(JSON.stringify({orig:orig.map(hash),candidate:[adult,art].map(hash),rows},null,2));
