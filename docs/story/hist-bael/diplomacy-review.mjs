// HIST-POLITICS review-only. Six normalized source bodies from 44cfb4ac549f6c2f91cb54d97e9a792dbe2f9d71, dialog.ts 13e9b1c5632c8ad36a20560f1b59a2a2241813a1.
// No game, dispatch, actual network or safety test; synthetic fixtures include deliberately inconsistent states.
// PASS on diagnostics means current behavior reproduced, not correct or approved policy.
function relationOf(state,villageId) {
  const v = state.villages.find((x) => x.id === villageId);
  if (!v) return 0;
  return v.relations['player'] ?? 0;
}

function setRelation(state,villageId,value) {
  const v = state.villages.find((x) => x.id === villageId);
  if (!v) return;
  v.relations['player'] = Math.max(-100, Math.min(100, value));
}

function stanceOf(state,villageId) {
  const r = relationOf(state, villageId);
  const v = state.villages.find((x) => x.id === villageId);
  if (v && v.atWar) return 'war';
  if (r >= 60) return 'ally';
  if (r >= -20) return 'peace';
  if (r < -40) return 'war';
  return 'neutral';
}

function applyPeace(state,villageId) {
  const r = relationOf(state, villageId);
  if (r < -20) return { ok: false, reason: 'relation' };
  const v = state.villages.find((x) => x.id === villageId);
  if (v) {
    v.atWar = false;
    for (const n of state.npcs) {
      if (n.villageId === villageId) {
        n.hostile = false;
        if (n.mood === 'raid') n.mood = 'idle';
      }
    }
  }
  setRelation(state, villageId, Math.max(r, 0));
  return { ok: true };
}

function applyAlliance(state,villageId) {
  const r = relationOf(state, villageId);
  if (r < 60) return { ok: false, reason: 'relation' };
  const v = state.villages.find((x) => x.id === villageId);
  if (v) v.allied = true;
  setRelation(state, villageId, Math.max(r, 60));
  return { ok: true };
}

function declareWar(state,villageId) {
  const v = state.villages.find((x) => x.id === villageId);
  if (v) {
    v.atWar = true;
    v.allied = false;
  }
  setRelation(state, villageId, Math.min(relationOf(state, villageId), -50));
  for (const n of state.npcs) {
    if (n.villageId === villageId && n.role !== 'child') {
      n.hostile = true;
      n.mood = 'raid';
    }
  }
}
function run(){
 const results=[];const add=(name,pass,diagnostic=false)=>results.push({name,pass,diagnostic});
 const fixture=(r=0,war=false,allied=false)=>({villages:[{id:"A",relations:{player:r,B:5},atWar:war,allied},{id:"B",relations:{player:10,A:5}}],npcs:[{id:"adult",villageId:"A",role:"adult",profession:"farmer",hostile:false,mood:"idle"},{id:"child",villageId:"A",role:"child",profession:"child",hostile:false,mood:"idle"},{id:"other",villageId:"B",role:"adult",profession:"farmer",hostile:false,mood:"idle"}]});
 for(const [r,expected] of [[-100,"war"],[-41,"war"],[-40,"neutral"],[-21,"neutral"],[-20,"peace"],[0,"peace"],[59,"peace"],[60,"ally"],[100,"ally"]])add("stance "+r,stanceOf(fixture(r),"A")===expected);
 let s=fixture();setRelation(s,"A",200);add("upper clamp",relationOf(s,"A")===100);setRelation(s,"A",-200);add("lower clamp",relationOf(s,"A")===-100);
 s=fixture(59);let before=JSON.stringify(s);add("alliance below threshold",!applyAlliance(s,"A").ok&&JSON.stringify(s)===before);
 s=fixture(60);add("alliance threshold",applyAlliance(s,"A").ok&&s.villages[0].allied&&stanceOf(s,"A")==="ally");
 s=fixture(-21,true);before=JSON.stringify(s);add("peace below threshold",!applyPeace(s,"A").ok&&JSON.stringify(s)===before);
 s=fixture(-20,true);s.npcs[0].hostile=true;s.npcs[0].mood="raid";add("peace clears war and hostility",applyPeace(s,"A").ok&&!s.villages[0].atWar&&!s.npcs[0].hostile&&s.npcs[0].mood==="idle"&&relationOf(s,"A")===0);
 s=fixture(80,false,true);declareWar(s,"A");add("war clears alliance",s.villages[0].atWar&&!s.villages[0].allied&&relationOf(s,"A")===-50&&stanceOf(s,"A")==="war");
 add("child role and other village unaffected",s.npcs[0].hostile&&!s.npcs[1].hostile&&!s.npcs[2].hostile&&relationOf(s,"B")===10);
 s=fixture(60,true,false);add("alliance returns success while war persists",applyAlliance(s,"A").ok&&s.villages[0].allied&&s.villages[0].atWar&&stanceOf(s,"A")==="war",true);
 s=fixture();before=JSON.stringify(s);add("missing village peace returns success",applyPeace(s,"absent").ok&&JSON.stringify(s)===before,true);
 s=fixture(0,false,true);add("allied flag versus stance divergence",s.villages[0].allied&&stanceOf(s,"A")==="peace",true);
 s=fixture(60);add("score alone displays alliance before explicit agreement",!s.villages[0].allied&&stanceOf(s,"A")==="ally",true);
 s=fixture();s.npcs[1].role="adult";declareWar(s,"A");add("inconsistent child profession treated hostile by role-only war guard",s.npcs[1].profession==="child"&&s.npcs[1].hostile,true);
 s=fixture();setRelation(s,"A",NaN);add("nonfinite relation not rejected by helper",Number.isNaN(relationOf(s,"A")),true);
 return results;
}
const results=run();
for(const row of results)console.log(JSON.stringify(row));
console.log(results.filter(x=>x.pass).length+"/"+results.length+" expected outcomes, "+results.filter(x=>x.diagnostic).length+" diagnostics");
if(results.some(x=>!x.pass))process.exitCode=1;
