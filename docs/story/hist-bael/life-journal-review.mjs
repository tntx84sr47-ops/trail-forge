// Review only, source 01b4a3edae5226a379a4b374b44d2b82a8779835, craft-journal.ts b4ac564d8ef0b2ab1dce342027a4076903090eac.
// Normalized copied helper bodies, synthetic inputs; no actual craft output, actor authorization,
// event queue, save/rejoin, game or UI test. Diagnostics are not proof of reachable defects.
const JOURNAL_MAX=400;
const all=state=>state.market?.cj;
function journalCraft(state,events,pid,item,grade) {
  const mk = state.market;
  const out = { first: false, legendary: false };
  if (!mk || !pid || typeof item !== 'string' || !item) return out;
  const rec = ((mk.cj ??= {})[pid] ??= { r: {} });
  if (!rec.r || typeof rec.r !== 'object') rec.r = {};
  if (rec.r[item] === undefined && Object.keys(rec.r).length < JOURNAL_MAX) {
    rec.r[item] = Math.round(state.simTime);
    out.first = true;
  }
  if (grade === 4 && !rec.l) {
    
    rec.l = { item, t: Math.round(state.simTime) };
    out.legendary = true;
    events.push({ type: 'toast', key: 'toast.journal_legend', args: { item }, pid });
  }
  return out;
}

function journalCrafted(state,events,pid,item) {
  let grade;
  for (const e of events.slice(-6)) {
    if (e.type !== 'toast' || e.key !== 'toast.crafted_grade') continue;
    const a = e.args;
    if (a?.item === item && typeof a.grade === 'number') grade = a.grade;
  }
  journalCraft(state, events, pid, item, grade);
}

function craftJournal(state,pid=state.activeId) {
  const rec = all(state)?.[pid];
  const rows = Object.entries(rec?.r ?? {})
    .filter(([, t]) => typeof t === 'number')
    .map(([item, t]) => ({ item, t }))
    .sort((a, b) => b.t - a.t);
  return { rows, legendary: rec?.l && typeof rec.l.item === 'string' ? rec.l : null };
}

function run(){
const results=[];const add=(name,pass,diagnostic=false)=>results.push({name,pass,diagnostic});
const fresh=()=>({market:{},activeId:"A",simTime:10.4,coins:50,inventory:[{id:"wood",qty:10}]});
let s=fresh(),e=[];add("first item",journalCraft(s,e,"A","hammer",0).first&&craftJournal(s).rows[0].t===10);
s.simTime=20;add("repeat preserves first time",!journalCraft(s,e,"A","hammer",1).first&&craftJournal(s).rows[0].t===10);
add("member B independent",journalCraft(s,e,"B","hammer",1).first&&craftJournal(s,"B").rows[0].t===20);
add("first legendary",journalCraft(s,e,"A","hammer",4).legendary&&craftJournal(s).legendary.t===20&&e.length===1&&e[0].pid==="A");
s.simTime=30;add("legendary remains first",!journalCraft(s,e,"A","axe",4).legendary&&craftJournal(s).legendary.item==="hammer"&&e.length===1);
add("newest first",craftJournal(s).rows[0].item==="axe");
add("no money/item reward",s.coins===50&&s.inventory[0].qty===10);
add("unknown member read empty",craftJournal(s,"C").rows.length===0);
add("invalid empty item rejected",!journalCraft(s,e,"A","",4).first);
s=fresh();e=[];for(let i=0;i<400;i++)journalCraft(s,e,"A","item"+i);add("400 record cap",craftJournal(s).rows.length===400&&!journalCraft(s,e,"A","extra").first);
add("legendary separate from cap",journalCraft(s,e,"A","extra",4).legendary&&craftJournal(s).rows.length===400);
s=fresh();e=[{type:"toast",key:"toast.crafted_grade",args:{item:"hammer",grade:4},pid:"B"}];journalCrafted(s,e,"A","hammer");add("foreign recent grade attributed to A in isolated helper",craftJournal(s).legendary?.item==="hammer",true);
s=fresh();e=[{type:"toast",key:"toast.crafted_grade",args:{item:"hammer",grade:4},pid:"A"},{type:"toast",key:"toast.crafted_grade",args:{item:"hammer",grade:0},pid:"A"}];journalCrafted(s,e,"A","hammer");add("last matching grade wins",craftJournal(s).legendary===null);
s=fresh();e=[{type:"toast",key:"toast.crafted_grade",args:{item:"axe",grade:4}}];journalCrafted(s,e,"A","hammer");add("different item grade ignored",craftJournal(s).legendary===null);
s=fresh();e=[{type:"toast",key:"toast.crafted_grade",args:{item:"hammer",grade:4}},...Array.from({length:6},()=>({type:"toast",key:"other"}))];journalCrafted(s,e,"A","hammer");add("outside last six ignored",craftJournal(s).legendary===null);
s=fresh();s.simTime=NaN;journalCraft(s,[],"A","hammer");add("nonfinite timestamp accepted and read as number",Number.isNaN(craftJournal(s).rows[0].t),true);
s=fresh();journalCraft(s,[],"A","unregistered");add("helper accepts unregistered item without catalog validation",craftJournal(s).rows[0].item==="unregistered",true);
return results;
}
const result=run();console.log(JSON.stringify(result,null,2));if(result.some(x=>!x.pass))process.exitCode=1;
