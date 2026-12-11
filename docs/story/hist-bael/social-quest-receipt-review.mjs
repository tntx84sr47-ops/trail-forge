// HIST-SOCIAL review only. Source main 4d3ce77f0cbbe726149bb174893826d09d024c55. Copied helpers, no actual game API.
const pins={
  "shared/dialog.ts": "13e9b1c5632c8ad36a20560f1b59a2a2241813a1",
  "shared/inventory.ts": "197a6b11b721da4e3f4cf12d183c8f3f550edd24",
  "shared/villages/sim.ts": "a38ec95e0a4cc34269b83cce7a45ad1287820e4d",
  "shared/create-game.ts": "9effcf407e10c38614e8799fbc83a49b6905ae78",
  "shared/multi.ts": "2969d39a568b7c363728d182c1ca868789eca248"
};
const plain=r=>r.g===undefined&&r.dur===undefined&&r.uid===undefined;
function takeItem(inv,id,qty) {
  const row = inv.find((r) => r.id === id && plain(r));
  if (!row || row.qty < qty) return false;
  row.qty -= qty;
  if (row.qty <= 0) inv.splice(inv.indexOf(row), 1);
  return true;
}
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
function turnInQuest(state) {
  const d = state.dialog;
  if (!d) return { ok: false };
  const aq = state.activeQuest && state.activeQuest.villageId === d.villageId ? state.activeQuest : null;
  if (!d.questId && aq) d.questId = `${aq.villageId}:${aq.key}:${aq.remain}`;
  if (!d.questId) return { ok: false };
  const [, key, remainStr] = d.questId.split(':');
  const remain = Number(remainStr) || 1;
  const k = key;
  if (!takeItem(state.inventory, k, remain)) return { ok: false };
  const v = state.villages.find((x) => x.id === d.villageId);
  if (!v?.project) return { ok: false };
  v.project.delivered = { ...v.project.delivered, [k]: (v.project.delivered?.[k] ?? 0) + remain };
  if (k in v.stock) v.stock[k] += remain;
  setRelation(state, d.villageId, relationOf(state, d.villageId) + 12);
  d.questId = null;
  state.activeQuest = null;
  return { ok: true };
}

function candidateTurnInQuest(state) {
  const d = state.dialog;
  if (!d) return { ok: false };
  const aq = state.activeQuest && state.activeQuest.villageId === d.villageId ? state.activeQuest : null;
  if (!d.questId && aq) d.questId = `${aq.villageId}:${aq.key}:${aq.remain}`;
  if (!d.questId) return { ok: false };
  const [, key, remainStr] = d.questId.split(':');
  const remain = Number(remainStr) || 1;
  const k = key;
  const v = state.villages.find((x) => x.id === d.villageId);
  if (!v?.project) return { ok: false };
  if (!takeItem(state.inventory, k, remain)) return { ok: false };
  v.project.delivered = { ...v.project.delivered, [k]: (v.project.delivered?.[k] ?? 0) + remain };
  if (k in v.stock) v.stock[k] += remain;
  setRelation(state, d.villageId, relationOf(state, d.villageId) + 12);
  d.questId = null;
  state.activeQuest = null;
  return { ok: true };
}

function fixture(q,remain,project,relation=0){return {dialog:{villageId:'v',questId:'v:wood:'+remain},activeQuest:{villageId:'v',key:'wood',remain},inventory:q?[{id:'wood',qty:q}]:[],villages:[{id:'v',relations:{player:relation},stock:{wood:20},project:project?{delivered:{wood:0}}:null}]};}
const qty=s=>s.inventory.reduce((n,r)=>n+r.qty,0);const clone=x=>JSON.parse(JSON.stringify(x));
let cases=0,fail=0,staleLoss=0,successful=0,dualCredit=0;
for(let q=0;q<=40;q++)for(let remain=1;remain<=20;remain++)for(const project of [false,true])for(const relation of [-100,0,95]){
 const a=fixture(q,remain,project,relation),b=clone(a),x=turnInQuest(a),y=candidateTurnInQuest(b);cases++;
 if(!project&&qty(a)<q)staleLoss++;
 if(x.ok){successful++;if(a.villages[0].stock.wood-20===remain&&a.villages[0].project.delivered.wood===remain)dualCredit++;}
 if(y.ok!==x.ok||(!y.ok&&qty(b)!==q)|| (y.ok&&JSON.stringify(a)!==JSON.stringify(b)))fail++;
}
let stanceCases=0;for(let r=-100;r<=100;r++)for(const atWar of [false,true]){const s={villages:[{id:'v',relations:{player:r},atWar}]};const expected=atWar?'war':r>=60?'ally':r>=-20?'peace':r< -40?'war':'neutral';stanceCases++;if(stanceOf(s,'v')!==expected)fail++;}
const result={pins,cases,fail,staleLoss,successful,dualCredit,stanceCases};console.log(JSON.stringify(result,null,2));if(fail&&typeof process!=='undefined')process.exitCode=1;
