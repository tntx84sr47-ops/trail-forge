// Review-only A/B wrapper: keeps real BoatView and piers, restores original visibility on failure.
import {Marine16View,marine16Enabled} from './marine16-view.mjs';
export function createMarine16BoatView(LegacyBoatView,search,readCamera,makeCandidate=()=>new Marine16View()){
 const legacy=new LegacyBoatView();if(!marine16Enabled(search))return legacy;
 let candidate=null,clock=0,hidden=new Map(),failed=false;
 function restore(){for(const [o,v] of hidden)o.visible=v;hidden.clear();}
 function hideLegacy(){for(const o of legacy.group.children){if(o.name==='boat-oars'||o.name.startsWith('boat-')){hidden.set(o,o.visible);o.visible=false;}}}
 function fail(){restore();failed=true;if(candidate){legacy.group.remove(candidate.group);candidate.dispose();candidate=null;}}
 try{candidate=makeCandidate();legacy.group.add(candidate.group);}catch(e){fail();}
 const stats=legacy.stats;
 return {group:legacy.group,stats,
 update(state,waterY,dt){
  restore();legacy.update(state,waterY,dt);
  if(failed||!candidate)return;clock+=Number.isFinite(dt)&&dt>=0?dt:0;
  try{
   const boats=state.boats??[],camera=readCamera(),result=candidate.update(boats,{time:clock,camera,waterY,quality:'mobile'});
   if(result.boats!==boats.length)throw Error('candidate coverage mismatch');
   // Verify exact legacy group coverage before hiding anything. Piers always remain visible.
   const expected=new Set(boats.map(b=>'boat-'+b.id)),found=new Set(legacy.group.children.filter(o=>expected.has(o.name)).map(o=>o.name));
   if(found.size!==expected.size||!legacy.group.children.some(o=>o.name==='boat-oars'))throw Error('legacy view contract changed');
   hideLegacy();candidate.group.visible=true;
  }catch(e){fail();}
 },
 dispose(){restore();if(candidate){legacy.group.remove(candidate.group);candidate.dispose();candidate=null;}failed=true;legacy.dispose?.();}
 };
}
