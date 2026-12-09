import assert from 'node:assert/strict';
import {createMarine16BoatView} from './marine16-ab.mjs';
class Legacy {
 constructor(){this.stats={boats:0,piers:2};this.group={children:[{name:'piers',visible:true},{name:'boat-oars',visible:true}],add(o){this.children.push(o)},remove(o){this.children=this.children.filter(x=>x!==o)}};}
 update(s){this.stats.boats=s.boats.length;this.group.children=this.group.children.filter(o=>!o.name.startsWith('boat-b'));for(const b of s.boats)this.group.add({name:'boat-'+b.id,visible:true});}
}
let calls=0,disposals=0,shouldThrow=false,coverage=true;
const factory=()=>({group:{name:'marine16-opt-in',visible:true},update(b){calls++;if(shouldThrow)throw Error('synthetic');return {boats:coverage?b.length:0}},dispose(){disposals++}});
const cam=()=>({x:0,z:0}),state={boats:[{id:'b1'}]},find=(v,n)=>v.group.children.find(o=>o.name===n);
const off=createMarine16BoatView(Legacy,'',cam,()=>{throw Error('default constructed candidate')});assert.ok(off instanceof Legacy);off.update(state);assert.ok(find(off,'boat-b1').visible);
const on=createMarine16BoatView(Legacy,'?marine16=1',cam,factory);on.update(state,0,.016);assert.ok(!find(on,'boat-b1').visible&&!find(on,'boat-oars').visible&&find(on,'piers').visible);assert.ok(on.stats.boats===1);
shouldThrow=true;on.update(state,0,.016);assert.ok(find(on,'boat-b1').visible&&find(on,'boat-oars').visible&&find(on,'piers').visible&&!find(on,'marine16-opt-in'));assert.ok(disposals===1);const count=calls;on.update(state,0,.016);assert.ok(calls===count);
shouldThrow=false;coverage=false;const miss=createMarine16BoatView(Legacy,'?marine16=1',cam,factory);miss.update(state,0,.016);assert.ok(find(miss,'boat-b1').visible&&find(miss,'boat-oars').visible);assert.ok(disposals===2);
coverage=true;const end=createMarine16BoatView(Legacy,'?marine16=1',cam,factory);end.update(state,0,.016);end.dispose();assert.ok(find(end,'boat-b1').visible&&find(end,'boat-oars').visible&&disposals===3);
console.log('MARINE-16 wrapper PASS: default-off, exact coverage, retained piers, exception fallback, mismatch fallback, dispose');


// Additional optional guard regression. The previous default-off and failure tests remain.
const guarded=createMarine16BoatView(Legacy,'?marine16=1&marine18guard=1',cam,factory);
const guardedCount=calls;
for(const extra of [{cart:'p'},{horses:['p']},{led:{p:['h']}},{riders:['p']},{passenger:'p'},{rower:'player'}]){
 guarded.update({boats:[{id:'b1',...extra}]},0,.016);
 assert.ok(find(guarded,'boat-b1').visible&&find(guarded,'boat-oars').visible&&!find(guarded,'marine16-opt-in').visible);
}
assert.ok(calls===guardedCount);
guarded.update({boats:[{id:'b1',rower:'npc'}]},0,.016);
assert.ok(calls===guardedCount+1&&!find(guarded,'boat-b1').visible&&find(guarded,'marine16-opt-in').visible);
guarded.dispose();
console.log('MARINE-18 guarded fallback PASS: six occupied cases and recovery');
