import assert from 'node:assert/strict';
import {heroLiveAction,wantsLiveAction,hasVisibleHeldMesh} from '../client/src/actors/hero-live-action.mjs';
const modes = {effort:['run','sprint','swim','work','build','swing_axe','chop','swing_pick','mine','hammer','harvest','use_tool','fight','help','carry'],focused:['craft','interact','aim_dart','throw_lasso','throw_net','crouch','ride_horse','talk'],quiet:['idle','walk','sleep','sit','jump','fall','wave','unknown','']};
let n=0;
for (const [mode,animations] of Object.entries(modes)) for (const anim of animations)
for (const speed of [-10,0,.1,1,3.4,9,30,NaN,Infinity,-Infinity])
for (const right of [false,true]) for (const left of [false,true]) {
 const result=heroLiveAction(anim,speed,right,left);
 assert.equal(result.mode,mode);
 assert.equal(result.speed,Number.isFinite(speed)?Math.max(0,Math.min(9,speed)):0);
 const expected=mode==='effort'?.54:mode==='focused'?.43:.34;
 assert.deepEqual(result.grip,{left:left?expected:0,right:right?expected:0});
 n++;
}
for (const [query,expected] of [['',false],['?heromotion=1',true],['?heromotion=0',false],['?heromotion=10',false],['?herohead=authored&heromotion=1',true],['?other=heromotion%3D1',false]]) {
 assert.equal(wantsLiveAction(query),expected);n++;
}
console.log(n+' action signal cases passed');

const group=(children=[],visible=true)=>({children,visible});
const mesh=(visible=true,material={visible:true})=>({children:[],visible,isMesh:true,material});
const cases=[[undefined,false],[group(),false],[group([group()]),false],
 [group([group([mesh()])]),true],[group([group([mesh()],false)]),false],
 [group([mesh(false)]),false],[group([mesh(true,{visible:false})]),false],
 [group([mesh(true,[{visible:false},{visible:true}])]),true],
 [group([mesh(true,[])]),false],[group([mesh()],false),false]];
for(const [node,expected] of cases)assert.equal(hasVisibleHeldMesh(node),expected);
console.log(cases.length+' held mesh visibility cases passed');
