import assert from 'node:assert/strict';
import {actorResponse,shadeActorProbe,contactTransmittance,displayRGB} from './actor-lighting-probe.mjs';
import {renderActorStudy,renderContactStudy} from './actor-lighting-study.mjs';
let checks=0;const check=(x,m)=>{checks++;assert.ok(x,m);};
const args={albedo:[.48,.29,.19],view:[0,0,1],light:[0,0,1],normal:[1,0,0],ambient:0};
for(const kind of Object.keys(actorResponse))for(let i=0;i<360;i++){
 const a=i*Math.PI/180,normal=[Math.sin(a),0,Math.cos(a)];
 for(const enhanced of [false,true]){
  const rgb=shadeActorProbe({...args,kind,normal,enhanced,thickness:1});
  check(rgb.every(x=>Number.isFinite(x)&&x>=0&&x<=3),'finite nonnegative radiance');
  check(displayRGB(rgb).every(x=>Number.isInteger(x)&&x>=0&&x<=255),'display bounded');
 }
}
const before=shadeActorProbe({...args,kind:'skin',enhanced:false}),after=shadeActorProbe({...args,kind:'skin',enhanced:true});
check(after[0]>before[0],'soft terminator');
const front={...args,kind:'skin',normal:[0,0,1]};
check(JSON.stringify(shadeActorProbe({...front,enhanced:false}))===JSON.stringify(shadeActorProbe({...front,enhanced:true})),'front key unchanged');
const c={x:0,z:0,rx:.5,rz:.3,height:0,weight:1,grounded:true,receiver:'a'};
const p={x:0,z:0,receiver:'a'};
check(contactTransmittance(p,[c])===.48,'ground contact floor');
check(contactTransmittance(p,[c,c])===.48,'no multiplying overlap');
check(contactTransmittance(p,[{...c,grounded:false}])===1,'no flying shadow');
check(contactTransmittance({...p,receiver:'b'},[c])===1,'receiver isolation');
check(contactTransmittance({...p,x:1},[c])===1,'outside ellipse');
check(contactTransmittance(p,[{...c,height:.24}])===1,'lift cutoff');
let prev=0;for(let i=0;i<=240;i++){const t=contactTransmittance(p,[{...c,height:i/1000}]);check(t>=prev&&t<=1,'smooth monotonic lift');prev=t;}
for(const render of [renderActorStudy,renderContactStudy]){
 const a=render(96,96,false),b=render(96,96,true);check(a.length===b.length&&a.length===96*96*4,'identical raster dimensions');check(a.some((v,i)=>v!==b[i]),'visible numerical change');
}
console.log(JSON.stringify({suite:'M3.7 actor lighting',checks,status:'PASS'}));
