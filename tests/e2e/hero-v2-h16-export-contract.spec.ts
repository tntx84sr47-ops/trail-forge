import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { audit } from '../../docs/hero/qa/export-contract-core.mjs';
const dummy='client/public/assets/hero-v2/hero-contract-dummy.glb';
const load=(path:string)=>{
  const b=readFileSync(path);
  if(b.length<20||b.readUInt32LE(0)!==0x46546c67||b.readUInt32LE(4)!==2||b.readUInt32LE(8)!==b.length||b.readUInt32LE(16)!==0x4e4f534a)throw Error('GLB header');
  const n=b.readUInt32LE(12);if(n<4||n%4||20+n>b.length)throw Error('GLB JSON chunk');
  return JSON.parse(b.subarray(20,20+n).toString('utf8'));
};
const contract=()=>JSON.parse(readFileSync('data/hero-v2/rig-contract.json','utf8'));
test('hero v2 exported rest origins and skin membership match contract',()=>{
  const r=audit(load(process.env.TF_HERO_V2_QA_GLB||dummy),contract());
  expect(r.rows).toHaveLength(22);expect(r.issues).toEqual([]);expect(r.skins).toBeGreaterThan(0);
});
test('hero v2 rest gate rejects broken source fixtures',()=>{
  const c=contract();const find=(g:any,name:string)=>g.nodes.find((n:any)=>n.name===name);
  const mutations:((g:any)=>void)[]=[
    g=>{find(g,'H_head').name='X_head'},
    g=>{find(g,'H_armL_elbow').translation[1]+=.01},
    g=>{find(g,'hero-held-tool').name='X_tool'},
    g=>{find(g,'gear-hat').name='hero-hair'},
    g=>{g.skins[0].joints=g.skins[0].joints.filter((i:number)=>g.nodes[i].name!=='H_head')},
    g=>{for(const n of g.nodes)delete n.skin}
  ];
  for(const mutate of mutations){const g=load(dummy);mutate(g);expect(audit(g,c).issues.length).toBeGreaterThan(0);}
});
