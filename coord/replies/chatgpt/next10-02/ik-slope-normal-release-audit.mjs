// Tests release only, not the actual action or pose runtime.
import fs from 'node:fs';
const p=fs.readFileSync(new URL('./ik-slope-normal-optin.patch',import.meta.url),'utf8');
const m=p.split('\n').filter(x=>x.startsWith('+')&&!x.startsWith('+++')).map(x=>x.slice(1)).join('\n');
const release=new Function(m.split('releaseSolePilot():void {')[1].split('\n  }')[0]);
let checks=0;for(const ownL of [false,true])for(const ownR of [false,true])for(const presentL of [false,true])for(const presentR of [false,true])for(const action of ['jump','fall','ride','carry','work','freeFeet','idle','walk']){let nL=0,nR=0;const f=n=>({rotation:{set:(...v)=>{if(v.join(',')!=='0,0,0')throw Error('reset');n()}}});const state={L:{soleOwned:ownL},R:{soleOwned:ownR},j:{legL:{foot:presentL?f(()=>nL++):undefined},legR:{foot:presentR?f(()=>nR++):undefined}}};release.call(state);release.call(state);if(state.L.soleOwned||state.R.soleOwned||nL!==Number(ownL&&presentL)||nR!==Number(ownR&&presentR))throw Error('release');checks++}console.log({checks});
