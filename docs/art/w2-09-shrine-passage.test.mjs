import assert from 'node:assert/strict';
import { inspectShrinePassage as inspect } from './w2-09-shrine-passage.mjs';
const matrix=(x=0,y=0,z=0)=>[1,0,0,0,0,1,0,0,0,0,1,0,x,y,z,1];
function fixture(tris,{offset=[0,0,0],instances=null,index=null,drawRange=null,hidden=false,rot=false,door=[0,0],boss=[0,-10]}={}){
  const position={itemSize:3,count:tris.length,getX:i=>tris[i][0],getY:i=>tris[i][1],getZ:i=>tris[i][2]};
  const scene={visible:true,parent:null};
  const root={name:'pilot',visible:!hidden,parent:scene,updateWorldMatrix(){},traverse(fn){fn(this);fn(mesh)}};
  const m=matrix(...offset);if(rot){m[0]=0;m[2]=-1;m[8]=1;m[10]=0;}
  const mesh={name:'stone',visible:true,parent:root,isMesh:true,matrixWorld:{elements:m},geometry:{attributes:{position},...(index?{index:{count:index.length,getX:i=>index[i]}}:{}),...(drawRange?{drawRange}:{})},...(instances?{isInstancedMesh:true,count:instances.length,instanceMatrix:{array:instances.flatMap(p=>matrix(...p))}}:{})};
  scene.traverse=fn=>{fn(scene);root.traverse(fn)};
  globalThis.window={__tf:{scene,state:{},game:{heightAt:()=>0}},__tfB1:{dg:()=>({door:{x:door[0],z:door[1]},boss:{x:boss[0],z:boss[1]}})}};
}
let passed=0;
function check(name,tris,opts,expected,params={}){
  fixture(tris,opts);
  try {
    if(expected instanceof RegExp)assert.throws(()=>inspect({rootName:'pilot',...params}),expected,name);
    else { const a=inspect({rootName:'pilot',...params});assert.equal(a.status==='REVIEW_OBSTRUCTION'?a.hits:a.status,expected,name); }
    passed++;
  } finally { delete globalThis.window; }
}
const cross=[[-2,1,0],[2,1,0],[0,2,0]],side=[[2,.5,0],[2,1.5,0],[2,1,1]],floor=[[-2,0,-2],[2,0,-2],[0,0,2]],roof=[[-2,2.5,-2],[2,2.5,-2],[0,2.5,2]];
check('crossing with vertices outside',cross,{},1);
check('side wall',side,{},'CLEAR_SURFACES');
check('floor under clearance',floor,{},'CLEAR_SURFACES');
check('roof above clearance',roof,{},'CLEAR_SURFACES');
check('world offset',cross,{offset:[0,0,5]},'CLEAR_SURFACES');
check('instance placement',side,{instances:[[0,0,0],[-2,0,0]]},1);
check('indexed',cross,{index:[2,1,0]},1);
check('draw range',[...side,...cross],{drawRange:{start:0,count:3}},'CLEAR_SURFACES');
check('rotation',side,{rot:true},1);
check('hidden root',cross,{hidden:true},/Candidate root hidden/);
check('bad index',cross,{index:[0,1,5]},/Index out of range/);
check('budget',[...cross,...cross],{},/Clearance triangle budget exceeded/,{maxTriangles:1});
check('nonfinite',[[NaN,1,0],cross[1],cross[2]],{},/Non-finite/);
check('degenerate',[[0,1,0],[0,1,0],[0,1,0]],{},/No usable/);
check('translated rotated door frame',cross,{offset:[10,0,20],door:[10,20],boss:[0,20]},1);
check('wrong scene root',cross,{},/Expected exactly one/,{rootName:'missing'});
check('invalid clearance',cross,{},/Invalid clearance contract/,{halfWidth:-1});
check('touching boundary',[[.65,.5,0],[.65,1.5,0],[.65,1,1]],{},1);
check('separated by 1 mm',[[.651,.5,0],[.651,1.5,0],[.651,1,1]],{},'CLEAR_SURFACES');
check('triangle AABB overlap but outside prism',[[1,1,2],[.5,1,3],[1,2,3]],{},'CLEAR_SURFACES');
console.log('W2-09 passage fixtures: '+passed+' PASS');
