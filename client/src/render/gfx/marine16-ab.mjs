// Review-only A/B wrapper: keeps real BoatView and piers, restores original visibility on failure.
import {Marine16View,marine16Enabled} from './marine16-view.mjs';
// Guarded review is intentionally conservative until skinned passengers and cargo fit are verified.
export function marine18BlockReason(boats){
 for(const b of boats??[]){
  if(b.cart||b.horses?.length||Object.values(b.led??{}).some(ids=>ids?.length))return 'animal/cart footprint unverified';
  if(b.passenger||b.riders?.length||(b.rower&&b.rower!=='npc'))return 'passenger skin/seat fit unverified';
 }
 return null;
}
export function createMarine16BoatView(LegacyBoatView,search,readCamera,makeCandidate=()=>new Marine16View()){
 const legacy=new LegacyBoatView();if(!marine16Enabled(search))return legacy;
 let candidate=null,clock=0,hidden=new Map(),failed=false;
 const guarded=new URLSearchParams(search).get('marine18guard')==='1';
 function restore(){for(const [o,v] of hidden)o.visible=v;hidden.clear();}
 function hideLegacy(expected){for(const o of legacy.group.children){if(o.name==='boat-oars'||expected.has(o.name)){hidden.set(o,o.visible);o.visible=false;}}}
 function fail(){restore();failed=true;if(candidate){legacy.group.remove(candidate.group);candidate.dispose();candidate=null;}}
 try{candidate=makeCandidate();legacy.group.add(candidate.group);}catch(e){fail();}
 const stats=legacy.stats;
 return {group:legacy.group,stats,
 update(state,waterY,dt){
  restore();legacy.update(state,waterY,dt);
  if(failed||!candidate)return;clock+=Number.isFinite(dt)&&dt>=0?dt:0;
  try{
   const boats=state.boats??[];
   if(guarded&&marine18BlockReason(boats)){candidate.group.visible=false;candidate.model?.reset();return;}
   const camera=readCamera(),result=candidate.update(boats,{time:clock,camera,waterY,quality:'mobile'});
   if(result.boats!==boats.length)throw Error('candidate coverage mismatch');
   // Verify exact legacy group coverage before hiding anything. Piers always remain visible.
   const expected=new Set(boats.map(b=>'boat-'+b.id)),found=new Set(legacy.group.children.filter(o=>expected.has(o.name)).map(o=>o.name));
   if(expected.size!==boats.length||found.size!==expected.size||legacy.group.children.filter(o=>o.name==='boat-oars').length!==1)throw Error('legacy view contract changed');
   hideLegacy(expected);candidate.group.visible=true;
  }catch(e){fail();}
 },
 dispose(){restore();if(candidate){legacy.group.remove(candidate.group);candidate.dispose();candidate=null;}failed=true;legacy.dispose?.();}
 };
}
